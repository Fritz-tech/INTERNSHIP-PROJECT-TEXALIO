import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { expo } from '@better-auth/expo';
import { betterAuth } from 'better-auth';
import { bearer } from 'better-auth/plugins';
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
const hasEmailDelivery = Boolean(resendApiKey && emailFrom);

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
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

async function sendPasswordResetEmail({ user, url }) {
  const name = user?.name ? escapeHtml(user.name) : 'there';
  const safeUrl = escapeHtml(url);

  await sendResendEmail({
    to: user.email,
    subject: 'Reset your Textlio password',
    text: `Hi ${user?.name || 'there'},\n\nReset your Textlio password using this link:\n${url}\n\nIf you did not request this, you can safely ignore this email.`,
    html: `<p>Hi ${name},</p><p>Click the link below to reset your Textlio password:</p><p><a href="${safeUrl}">Reset password</a></p><p>If you did not request this, you can safely ignore this email.</p>`,
    label: 'Password reset email delivery',
  });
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
