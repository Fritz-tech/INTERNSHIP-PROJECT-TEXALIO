import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { expo } from '@better-auth/expo';
import { betterAuth } from 'better-auth';
import { bearer } from 'better-auth/plugins';
import nodemailer from 'nodemailer';
import os from 'node:os';

import './env.js';
import { db } from './db/client.js';


const requiredEnvVars = [
  'DATABASE_URL',
  'BETTER_AUTH_SECRET',
  'BETTER_AUTH_URL',
];

const missingEnvVars = requiredEnvVars.filter((key) => {
  const value = process.env[key];
  return !value || !value.trim();
});

if (missingEnvVars.length > 0) {
  throw new Error(
    `Missing required Better Auth environment variable(s): ${missingEnvVars.join(', ')}`
  );
}

const isProduction = process.env.NODE_ENV === 'production';
const resendApiKey = process.env.RESEND_API_KEY?.trim();
const emailFrom = process.env.EMAIL_FROM?.trim();
// Gmail needs no domain: a Google account plus an app password is enough.
const gmailUser = process.env.GMAIL_USER?.trim();
const gmailAppPassword = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, '');
const hasResend = Boolean(resendApiKey && emailFrom);
const gmailTransport =
  !hasResend && gmailUser && gmailAppPassword
    ? nodemailer.createTransport({
        service: 'gmail',
        auth: { user: gmailUser, pass: gmailAppPassword },
      })
    : null;
const hasEmailDelivery = hasResend || Boolean(gmailTransport);

if (!hasEmailDelivery) {
  console.warn(
    'Password reset emails are off: set GMAIL_USER and GMAIL_APP_PASSWORD, or RESEND_API_KEY and EMAIL_FROM.'
  );
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function sendEmail(message) {
  if (gmailTransport) {
    await gmailTransport.sendMail({
      from: { name: 'Textlio', address: gmailUser },
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });
    return;
  }
  await sendResendEmail(message);
}

async function sendResendEmail({ to, subject, text, html, label }) {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${resendApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: emailFrom,
      to: [to],
      subject,
      text,
      html,
    }),
  });

  if (!response.ok) {
    throw new Error(`${label} failed (HTTP ${response.status}).`);
  }
}

async function sendPasswordResetEmail({ user, token }) {
  const name = user?.name?.trim() || 'there';
  // Opens a page on this server, so the link works on any phone or computer,
  // with or without the app installed.
  const base = process.env.BETTER_AUTH_URL.trim().replace(/\/+$/, '');
  const url = `${base}/reset-password?token=${encodeURIComponent(token)}`;
  const safeUrl = escapeHtml(url);

  try {
    await sendEmail({
      to: user.email,
      subject: 'Reset your Textlio password',
      text: `Hi ${name},\n\nUse this link to choose a new Textlio password:\n${url}\n\nIt works once and expires in 1 hour. If you did not ask for this, ignore this email and your password stays the same.`,
      html: `<div style="background:#F3F3F6;padding:32px 16px;font-family:Inter,Arial,sans-serif;color:#111116"><div style="max-width:440px;margin:0 auto;background:#FFFFFF;border-radius:24px;padding:32px"><p style="margin:0 0 20px;font-size:18px;font-weight:700">Textlio</p><h1 style="margin:0 0 12px;font-size:26px;line-height:1.2">Reset your password</h1><p style="margin:0 0 24px;font-size:15px;line-height:1.5;color:#6B6B76">Hi ${escapeHtml(name)}, tap the button to choose a new password. The link works once and expires in 1 hour.</p><a href="${safeUrl}" style="display:inline-block;background:#5B4EF5;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:15px;padding:15px 26px;border-radius:999px">Choose a new password</a><p style="margin:24px 0 0;font-size:13px;line-height:1.5;color:#6B6B76">If you did not ask for this, ignore this email and your password stays the same.</p></div></div>`,
      label: 'Password reset email delivery',
    });
  } catch (error) {
    console.error('Password reset email failed:', error?.message || error);
    throw error;
  }
}

function getDevTrustedLanOrigins() {
  const origins = new Set([
    'exp://',
    'exp://*',
    'http://localhost:8081',
    'http://127.0.0.1:8081',
    'http://10.0.2.2:8081',
  ]);

  const interfaces = os.networkInterfaces();
  for (const entries of Object.values(interfaces)) {
    if (!entries) continue;
    for (const entry of entries) {
      if (entry.family === 'IPv4' && !entry.internal && entry.address) {
        origins.add(`http://${entry.address}:8081`);
        origins.add(`exp://${entry.address}`);
        origins.add(`exp://${entry.address}:*`);
      }
    }
  }

  return Array.from(origins);
}

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: 'pg',
  }),
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL,
  session: {
    expiresIn: 60 * 60 * 24 * 60,
    updateAge: 60 * 60 * 24,
  },
  user: {
    additionalFields: {
      phone: {
        type: 'string',
        required: false,
        input: true,
      },
      username: {
        type: 'string',
        required: false,
        input: true,
      },
      about: {
        type: 'string',
        required: false,
        input: true,
      },
    },
  },
  emailAndPassword: {
    enabled: true,
    ...(hasEmailDelivery
      ? {
          sendResetPassword: sendPasswordResetEmail,
          resetPasswordTokenExpiresIn: 60 * 60,
          // A reset signs out every device, including anyone who got in before.
          revokeSessionsOnPasswordReset: true,
        }
      : {}),
  },
  trustedOrigins: [
    'telegram://',
    'telegram://*',
    // Hosted web app origins, comma-separated, e.g.
    // WEB_APP_ORIGINS=https://textlio.expo.app,https://textlio--*.expo.app
    ...(process.env.WEB_APP_ORIGINS || '')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    ...(isProduction ? [] : getDevTrustedLanOrigins()),
  ],
  // bearer: the hosted web app authenticates with a signed session token in
  // the Authorization header, since browsers block cross-site auth cookies.
  plugins: [expo(), bearer({ requireSignature: true })],
});
