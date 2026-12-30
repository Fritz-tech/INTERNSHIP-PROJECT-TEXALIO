
import { and, asc, desc, eq, gt, ilike, ne, notInArray, or } from "drizzle-orm";
import { verifyPassword } from "better-auth/crypto";
import { fromNodeHeaders, toNodeHandler } from "better-auth/node";
import { GoogleGenAI } from "@google/genai";
import { StreamClient } from "@stream-io/node-sdk";
import cors from "cors";
import express from "express";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { fileURLToPath } from "node:url";

import "./env.js";
import { auth } from "./auth.js";
import { db, pool } from "./db/client.js";
import {
  describeRecall,
  loadPromptContext,
  registerAiHistoryRoutes,
  saveExchange,
} from "./ai-history.js";
import {
  MediaError,
  generateFreeImage,
} from "./free-media.js";
import { planImage } from "./image-planner.js";
import {
  generateKieImage,
  generateKieVideo,
  getAiModelsCatalog,
  isKieConfigured,
} from "./kie-media.js";
import { registerPasswordResetPage } from "./reset-page.js";
import { deleteFromR2, fetchFromR2, uploadBufferToR2 } from "./r2.js";
import {
  account,
  archivedChat,
  blockedUser,
  chatReminder,
  mediaAsset,
  musicTrack,
  user,
  userStatus,
} from "./db/schema.ts";


const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const AVATARS_DIR = path.resolve(__dirname, "uploads/avatars");
const MEDIA_DIR = path.resolve(__dirname, "uploads/media");

const app = express();

app.use(
  cors({
    origin: true,
    credentials: true,
  })
);

// Mount Better Auth before express.json() so request bodies are not pre-consumed.
app.all("/api/auth/*splat", toNodeHandler(auth));

registerPasswordResetPage(app);

app.use(express.json({ limit: "30mb" }));

// Stream server client
const streamClient = new StreamClient(
  process.env.STREAM_API_KEY,
  process.env.STREAM_API_SECRET
);

async function getVerifiedSession(req, res) {
  const sessionData = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
  });

  if (!sessionData?.session || !sessionData?.user?.id) {
    res.status(401).json({
      error: "Authentication required",
    });
    return null;
  }

  return sessionData;
}

async function issueAuthenticatedStreamToken(req, res, serviceLabel) {
  try {
    const apiKey = process.env.STREAM_API_KEY?.trim();
    const apiSecret = process.env.STREAM_API_SECRET?.trim();

    if (!apiKey || !apiSecret) {
      return res.status(500).json({
        error: `Stream ${serviceLabel} is not configured on the server`,
      });
    }

    const sessionData = await getVerifiedSession(req, res);
    if (!sessionData) {
      return;
    }

    const authUser = sessionData.user;
    const streamUser = buildStreamUserPayload(authUser, false);

    await streamClient.upsertUsers([streamUser]);

    const token = streamClient.generateUserToken({
      user_id: authUser.id,
    });

    return res.json({
      apiKey,
      user: streamUser,
      token,
    });
  } catch (error) {
    console.error(`${serviceLabel} token generation failed:`, error);
    return res.status(500).json({
      error: `Could not generate ${serviceLabel} token`,
    });
  }
}

function parseBoundedInt(value, fallback, min, max) {
  const parsed = Number.parseInt(String(value ?? ""), 10);
  if (Number.isNaN(parsed)) {
    return fallback;
  }
  return Math.min(Math.max(parsed, min), max);
}

// Authenticated Stream Video token endpoint (derives identity exclusively from Better Auth session)
app.post("/token", (req, res) =>
  issueAuthenticatedStreamToken(req, res, "Video")
);

// Authenticated Stream Chat token endpoint
app.post("/chat-token", (req, res) =>
  issueAuthenticatedStreamToken(req, res, "Chat")
);

const AVATAR_MIME_TO_EXT = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const EXT_TO_MIME = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

function sanitizeIdForFilename(id) {
  return String(id).replace(/[^a-zA-Z0-9_-]/g, "_");
}

function buildPublicUploadUrl(req, filename) {
  const forwardedProto = req.get("x-forwarded-proto");
  const protocol = (forwardedProto ? forwardedProto.split(",")[0].trim() : req.protocol) || "http";
  const host = req.get("host");
  if (!host) {
    return `/uploads/avatars/${filename}`;
  }
  return `${protocol}://${host}/uploads/avatars/${filename}`;
}

function buildStreamUserPayload(authUser, clearEmptyImage = true) {
  const custom = {};
  if (typeof authUser.username === "string" && authUser.username.trim()) {
    custom.username = authUser.username.trim();
  } else {
    custom.username = null;
  }
  if (typeof authUser.about === "string" && authUser.about.trim()) {
    custom.about = authUser.about.trim();
  } else {
    custom.about = null;
  }

  return {
    id: authUser.id,
    ...(authUser.name?.trim() ? { name: authUser.name.trim() } : {}),
    ...(typeof authUser.image === "string" && authUser.image.trim()
      ? { image: authUser.image.trim() }
      : clearEmptyImage
        ? { image: "" }
        : {}),
    custom,
  };
}

async function syncUserToStream(authUser) {
  if (!process.env.STREAM_API_KEY?.trim() || !process.env.STREAM_API_SECRET?.trim()) {
    return;
  }
  const streamUser = buildStreamUserPayload(authUser, true);
  await streamClient.upsertUsers([streamUser]);
}

async function removePreviousLocalAvatar(imageUrl, currentUserId) {
  if (typeof imageUrl !== "string" || !imageUrl.includes("/uploads/avatars/")) {
    return;
  }
  const existingFilename = path.basename(imageUrl.split("?")[0]);
  const expectedPrefix = `${sanitizeIdForFilename(currentUserId)}-`;
  if (!existingFilename.startsWith(expectedPrefix)) {
    return;
  }
  const existingPath = path.join(AVATARS_DIR, existingFilename);
  await fs.unlink(existingPath).catch(() => {});
}

const MEDIA_MIME_TO_EXT = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "video/webm": "webm",
  "video/x-m4v": "m4v",
  "video/3gpp": "3gp",
  "audio/mpeg": "mp3",
  "audio/mp3": "mp3",
  "audio/mp4": "m4a",
  "audio/m4a": "m4a",
  "audio/x-m4a": "m4a",
  "audio/aac": "aac",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/ogg": "ogg",
  "audio/webm": "webm",
};

function buildPublicMediaUrl(req, folder, filename) {
  const forwardedProto = req.get("x-forwarded-proto");
  const protocol = (forwardedProto ? forwardedProto.split(",")[0].trim() : req.protocol) || "http";
  const host = req.get("host");
  if (!host) {
    return `/uploads/${folder}/${filename}`;
  }
  return `${protocol}://${host}/uploads/${folder}/${filename}`;
}

function parseMultipartUpload(rawBuffer, contentTypeHeader) {
  const match = /boundary=(?:"([^"]+)"|([^;\s]+))/i.exec(contentTypeHeader || "");
  if (!match) return null;
  const boundary = match[1] || match[2];
  const boundaryBuf = Buffer.from(`--${boundary}`);
  const headerEndMarker = Buffer.from("\r\n\r\n");

  let cursor = rawBuffer.indexOf(boundaryBuf);
  while (cursor !== -1) {
    cursor += boundaryBuf.length;
    if (rawBuffer[cursor] === 45 && rawBuffer[cursor + 1] === 45) break; // -- end
    if (rawBuffer[cursor] === 13 && rawBuffer[cursor + 1] === 10) cursor += 2;

    const headerEnd = rawBuffer.indexOf(headerEndMarker, cursor);
    if (headerEnd === -1) break;

    const headerText = rawBuffer.slice(cursor, headerEnd).toString("utf8");
    const bodyStart = headerEnd + 4;
    const nextBoundary = rawBuffer.indexOf(boundaryBuf, bodyStart);
    if (nextBoundary === -1) break;

    // Strip trailing \r\n before the next boundary
    let bodyEnd = nextBoundary;
    if (rawBuffer[bodyEnd - 2] === 13 && rawBuffer[bodyEnd - 1] === 10) {
      bodyEnd -= 2;
    }

    if (/filename="/i.test(headerText)) {
      const nameMatch = /filename="([^"]+)"/i.exec(headerText);
      const mimeMatch = /Content-Type:\s*([^\r\n;]+)/i.exec(headerText);
      return {
        buffer: rawBuffer.slice(bodyStart, bodyEnd),
        fileName: nameMatch?.[1] || "",
        mimeType: mimeMatch?.[1]?.trim().toLowerCase() || "",
      };
    }

    cursor = nextBoundary;
  }
  return null;
}

function normalizeUploadedMime(rawMime, ext) {
  const clean = String(rawMime || "").split(";")[0].trim().toLowerCase();
  if (clean === "image/jpg") return "image/jpeg";
  if (clean && clean !== "application/octet-stream" && clean !== "image" && clean !== "video") {
    return clean;
  }
  const byExt = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    heic: "image/heic",
    mp4: "video/mp4",
    mov: "video/quicktime",
    m4v: "video/x-m4v",
    webm: "video/webm",
    "3gp": "video/3gpp",
    mp3: "audio/mpeg",
    m4a: "audio/mp4",
    aac: "audio/aac",
    wav: "audio/wav",
    ogg: "audio/ogg",
  };
  return byExt[ext] || clean || "application/octet-stream";
}

async function storeUploadedMedia({ req, userId, buffer, filename, mimeType }) {
  const normalizedMime = normalizeUploadedMime(
    mimeType,
    path.extname(filename).replace(".", "").toLowerCase()
  );

  // Store MP4, PNG, JPG, and audio assets up to 25 MB directly in Neon PostgreSQL
  if (userId && buffer.length <= 25 * 1024 * 1024) {
    try {
      await pool.query(
        `INSERT INTO "media_asset" ("id", "user_id", "filename", "mime_type", "size_bytes", "data")
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT ("filename") DO NOTHING`,
        [crypto.randomUUID(), userId, filename, normalizedMime, buffer.length, buffer]
      );
    } catch (dbErr) {
      console.warn("Media DB store warning:", dbErr?.message || dbErr);
    }
  }

  const r2Result = await uploadBufferToR2({
    key: `media/${filename}`,
    buffer,
    contentType: normalizedMime,
  });

  if (r2Result.uploaded) {
    return {
      url: r2Result.publicUrl || buildPublicMediaUrl(req, "r2", filename),
      storage: "r2",
    };
  }

  await fs.mkdir(MEDIA_DIR, { recursive: true });
  await fs.writeFile(path.join(MEDIA_DIR, filename), buffer);
  return {
    url: buildPublicMediaUrl(req, "media", filename),
    storage: "local",
  };
}

app.get("/uploads/r2/:filename", async (req, res) => {
  try {
    const safeName = path.basename(String(req.params.filename || ""));
    if (!safeName || safeName === "." || safeName === "..") {
      return res.status(400).json({ error: "Invalid filename" });
    }

    const r2Response = await fetchFromR2({
      key: `media/${safeName}`,
      rangeHeader: req.get("range"),
    });

    if (!r2Response || !r2Response.ok) {
      return res.status(r2Response?.status || 404).json({ error: "Media not found" });
    }

    res.status(r2Response.status);
    for (const headerName of [
      "content-type",
      "content-length",
      "content-range",
      "accept-ranges",
      "etag",
      "cache-control",
    ]) {
      const val = r2Response.headers.get(headerName);
      if (val) res.setHeader(headerName, val);
    }
    if (!r2Response.headers.get("accept-ranges")) {
      res.setHeader("Accept-Ranges", "bytes");
    }

    if (!r2Response.body) {
      return res.end();
    }
    Readable.fromWeb(r2Response.body).pipe(res);
  } catch (error) {
    console.error("R2 media stream failed:", error);
    return res.status(500).json({ error: "Could not stream media" });
  }
});

app.use(
  "/uploads/media",
  express.static(MEDIA_DIR, {
    maxAge: "365d",
    acceptRanges: true,
    fallthrough: true,
  })
);

// Fallback media streaming directly from Neon PostgreSQL media_asset table (with HTTP 206 byte ranges for MP4 video)
app.get("/uploads/media/:filename", async (req, res) => {
  try {
    const safeName = path.basename(String(req.params.filename || ""));
    if (!safeName || safeName === "." || safeName === "..") {
      return res.status(400).json({ error: "Invalid filename" });
    }

    const result = await pool.query(
      `SELECT "mime_type", "size_bytes", "data" FROM "media_asset" WHERE "filename" = $1 LIMIT 1`,
      [safeName]
    );
    const row = result.rows[0];
    if (!row?.data) {
      return res.status(404).json({ error: "Media not found" });
    }

    const buf = Buffer.isBuffer(row.data) ? row.data : Buffer.from(row.data);
    const total = buf.length;
    const range = req.get("range");

    res.setHeader("Content-Type", row.mime_type || "application/octet-stream");
    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");

    if (range) {
      const match = /bytes=(\d+)-(\d*)/.exec(range);
      if (match) {
        const start = Number.parseInt(match[1], 10);
        const end = match[2]
          ? Math.min(Number.parseInt(match[2], 10), total - 1)
          : total - 1;
        if (start >= 0 && start < total && end >= start) {
          res.status(206);
          res.setHeader("Content-Range", `bytes ${start}-${end}/${total}`);
          res.setHeader("Content-Length", String(end - start + 1));
          return res.send(buf.subarray(start, end + 1));
        }
      }
    }

    res.setHeader("Content-Length", String(total));
    return res.send(buf);
  } catch (error) {
    console.error("DB media stream failed:", error);
    return res.status(500).json({ error: "Could not stream media" });
  }
});

// Multipart OR raw binary media upload for status videos/images, AI media, and music (R2 primary, local disk fallback)
app.post(
  "/uploads/media",
  express.raw({ type: "*/*", limit: "100mb" }),
  async (req, res) => {
    try {
      const sessionData = await getVerifiedSession(req, res);
      if (!sessionData) return;

      const contentType = String(req.get("content-type") || "").toLowerCase();
      const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);

      let buffer = rawBody;
      let rawMime = String(req.get("x-mime-type") || "application/octet-stream")
        .split(";")[0]
        .trim()
        .toLowerCase();
      let rawFilename = String(req.get("x-filename") || "");

      if (contentType.includes("multipart/form-data")) {
        const parsed = parseMultipartUpload(rawBody, req.get("content-type"));
        if (!parsed) {
          return res.status(400).json({ error: "Invalid multipart media upload" });
        }
        buffer = parsed.buffer;
        if (parsed.mimeType) rawMime = parsed.mimeType;
        if (parsed.fileName) rawFilename = parsed.fileName;
      }

      const extFromName = path.extname(rawFilename).replace(".", "").toLowerCase();
      const ext =
        MEDIA_MIME_TO_EXT[rawMime] ||
        (extFromName.match(/^[a-z0-9]{2,5}$/) ? extFromName : "bin");

      if (
        !MEDIA_MIME_TO_EXT[rawMime] &&
        ![
          "jpg",
          "jpeg",
          "png",
          "webp",
          "heic",
          "mp4",
          "mov",
          "m4v",
          "webm",
          "3gp",
          "mp3",
          "m4a",
          "aac",
          "wav",
          "ogg",
        ].includes(ext)
      ) {
        return res.status(400).json({ error: "Unsupported media file type" });
      }

      if (!buffer.length) {
        return res.status(400).json({ error: "Empty media upload" });
      }
      if (buffer.length > 100 * 1024 * 1024) {
        return res.status(413).json({ error: "Media file must be under 100 MB" });
      }

      const filename = `${sanitizeIdForFilename(sessionData.user.id)}-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`;
      const normalizedMime = normalizeUploadedMime(rawMime, ext);
      const stored = await storeUploadedMedia({
        req,
        userId: sessionData.user.id,
        buffer,
        filename,
        mimeType: normalizedMime,
      });

      return res.status(201).json({
        url: stored.url,
        storage: stored.storage,
        filename,
        mimeType: normalizedMime,
        size: buffer.length,
      });
    } catch (error) {
      console.error("Media upload failed:", error);
      return res.status(500).json({ error: "Could not upload media file" });
    }
  }
);

// Serve uploaded profile photos publicly so any user can load another user's avatar
app.get("/uploads/avatars/:filename", async (req, res) => {
  try {
    const safeName = path.basename(String(req.params.filename || ""));
    if (!safeName || safeName === "." || safeName === "..") {
      return res.status(400).json({ error: "Invalid filename" });
    }
    const ext = path.extname(safeName).toLowerCase();
    const contentType = EXT_TO_MIME[ext];
    if (!contentType) {
      return res.status(404).json({ error: "Not found" });
    }

    const filePath = path.join(AVATARS_DIR, safeName);
    const data = await fs.readFile(filePath);
    res.setHeader("Content-Type", contentType);
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    return res.send(data);
  } catch {
    return res.status(404).json({ error: "Photo not found" });
  }
});

// Update authenticated user profile fields (display name, username, about, phone) and sync to Stream
app.post("/profile", async (req, res) => {
  try {
    const sessionData = await getVerifiedSession(req, res);
    if (!sessionData) return;

    const updates = {};
    if (typeof req.body?.name === "string") {
      const trimmedName = req.body.name.trim();
      if (!trimmedName) {
        return res.status(400).json({ error: "Display name cannot be empty" });
      }
      updates.name = trimmedName;
    }

    if (req.body && Object.prototype.hasOwnProperty.call(req.body, "phone")) {
      if (req.body.phone === null || req.body.phone === "") {
        updates.phone = null;
      } else if (typeof req.body.phone === "string") {
        const cleaned = req.body.phone.trim();
        if (cleaned.length > 0 && !/^\+?[0-9\s\-().]{6,22}$/.test(cleaned)) {
          return res.status(400).json({ error: "Enter a valid phone number" });
        }
        updates.phone = cleaned || null;
      }
    }

    if (req.body && Object.prototype.hasOwnProperty.call(req.body, "username")) {
      if (req.body.username === null || req.body.username === "") {
        updates.username = null;
      } else if (typeof req.body.username === "string") {
        const normalized = req.body.username.trim().replace(/^@/, "").toLowerCase();
        if (!normalized) {
          updates.username = null;
        } else {
          if (!/^[a-z0-9_]{3,20}$/.test(normalized)) {
            return res.status(400).json({
              error: "Username must be 3 to 20 lowercase letters, numbers, or underscores",
            });
          }
          const existing = await db
            .select({ id: user.id })
            .from(user)
            .where(and(eq(user.username, normalized), ne(user.id, sessionData.user.id)))
            .limit(1);
          if (existing.length > 0) {
            return res.status(409).json({ error: "That username is already taken" });
          }
          updates.username = normalized;
        }
      }
    }

    if (req.body && Object.prototype.hasOwnProperty.call(req.body, "about")) {
      if (req.body.about === null || req.body.about === "") {
        updates.about = null;
      } else if (typeof req.body.about === "string") {
        const cleanedAbout = req.body.about.trim();
        if (cleanedAbout.length > 160) {
          return res.status(400).json({ error: "Bio must be 160 characters or fewer" });
        }
        updates.about = cleanedAbout || null;
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: "No valid profile fields provided" });
    }

    const [updated] = await db
      .update(user)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(user.id, sessionData.user.id))
      .returning({
        id: user.id,
        name: user.name,
        email: user.email,
        image: user.image,
        phone: user.phone,
        username: user.username,
        about: user.about,
      });

    if (!updated) {
      return res.status(404).json({ error: "User not found" });
    }

    await syncUserToStream(updated).catch(() => {});
    return res.json({ user: updated });
  } catch (error) {
    if (error && typeof error === "object" && (error.code === "23505" || error.cause?.code === "23505")) {
      return res.status(409).json({ error: "That username is already taken" });
    }
    console.error("Profile update failed:", error);
    return res.status(500).json({ error: "Could not update profile" });
  }
});

// Upload authenticated user profile photo to backend storage and sync to Stream
app.post("/profile/photo", async (req, res) => {
  try {
    const sessionData = await getVerifiedSession(req, res);
    if (!sessionData) return;

    let rawBase64 = typeof req.body?.base64 === "string" ? req.body.base64.trim() : "";
    let mimeType =
      typeof req.body?.mimeType === "string"
        ? req.body.mimeType.trim().toLowerCase()
        : "";

    if (!rawBase64 && typeof req.body?.dataUrl === "string") {
      const match = /^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/.exec(
        req.body.dataUrl.trim()
      );
      if (match) {
        mimeType = match[1].toLowerCase();
        rawBase64 = match[2];
      }
    }

    if (!rawBase64) {
      return res.status(400).json({ error: "No image data received" });
    }

    const ext = AVATAR_MIME_TO_EXT[mimeType] || "jpg";
    const buffer = Buffer.from(rawBase64, "base64");
    if (!buffer.length) {
      return res.status(400).json({ error: "Invalid image payload" });
    }
    if (buffer.length > 6 * 1024 * 1024) {
      return res.status(413).json({ error: "Profile photo must be under 6 MB" });
    }

    await fs.mkdir(AVATARS_DIR, { recursive: true });
    const filename = `${sanitizeIdForFilename(sessionData.user.id)}-${Date.now()}.${ext}`;
    const destPath = path.join(AVATARS_DIR, filename);
    await fs.writeFile(destPath, buffer);

    const publicImageUrl = buildPublicUploadUrl(req, filename);
    const previousImage = sessionData.user.image;

    const [updated] = await db
      .update(user)
      .set({ image: publicImageUrl, updatedAt: new Date() })
      .where(eq(user.id, sessionData.user.id))
      .returning({
        id: user.id,
        name: user.name,
        email: user.email,
        image: user.image,
        phone: user.phone,
        username: user.username,
        about: user.about,
      });

    if (previousImage) {
      await removePreviousLocalAvatar(previousImage, sessionData.user.id);
    }

    await syncUserToStream(updated ?? { ...sessionData.user, image: publicImageUrl }).catch(
      () => {}
    );

    return res.json({
      image: publicImageUrl,
      user: updated,
    });
  } catch (error) {
    console.error("Profile photo upload failed:", error);
    return res.status(500).json({ error: "Could not upload profile photo" });
  }
});

// Remove authenticated user profile photo and sync to Stream
app.delete("/profile/photo", async (req, res) => {
  try {
    const sessionData = await getVerifiedSession(req, res);
    if (!sessionData) return;

    const previousImage = sessionData.user.image;
    const [updated] = await db
      .update(user)
      .set({ image: null, updatedAt: new Date() })
      .where(eq(user.id, sessionData.user.id))
      .returning({
        id: user.id,
        name: user.name,
        email: user.email,
        image: user.image,
        phone: user.phone,
        username: user.username,
        about: user.about,
      });

    if (previousImage) {
      await removePreviousLocalAvatar(previousImage, sessionData.user.id);
    }

    await syncUserToStream(updated ?? { ...sessionData.user, image: null }).catch(
      () => {}
    );

    return res.json({ image: null, user: updated });
  } catch (error) {
    console.error("Profile photo removal failed:", error);
    return res.status(500).json({ error: "Could not remove profile photo" });
  }
});

// Real-time persistent user blocking endpoints
app.get("/blocks", async (req, res) => {
  try {
    const sessionData = await getVerifiedSession(req, res);
    if (!sessionData) return;

    const currentUserId = sessionData.user.id;
    const blockedRows = await db
      .select({
        id: user.id,
        name: user.name,
        image: user.image,
        blockedAt: blockedUser.createdAt,
      })
      .from(blockedUser)
      .innerJoin(user, eq(blockedUser.blockedId, user.id))
      .where(eq(blockedUser.blockerId, currentUserId))
      .orderBy(asc(user.name));

    const blockedByRows = await db
      .select({
        blockerId: blockedUser.blockerId,
      })
      .from(blockedUser)
      .where(eq(blockedUser.blockedId, currentUserId));

    return res.json({
      blockedUsers: blockedRows.map((row) => ({
        id: row.id,
        name: typeof row.name === "string" ? row.name.trim() : "Textlio User",
        image:
          typeof row.image === "string" && row.image.trim()
            ? row.image.trim()
            : null,
        blockedAt: row.blockedAt,
      })),
      blockedByIds: blockedByRows.map((r) => r.blockerId),
    });
  } catch (error) {
    console.error("Fetch blocked users failed:", error);
    return res.status(500).json({ error: "Could not load blocked users" });
  }
});

app.post("/blocks", async (req, res) => {
  try {
    const sessionData = await getVerifiedSession(req, res);
    if (!sessionData) return;

    const currentUserId = sessionData.user.id;
    const targetUserId =
      typeof req.body?.targetUserId === "string" ? req.body.targetUserId.trim() : "";

    if (!targetUserId || targetUserId === currentUserId) {
      return res.status(400).json({ error: "Invalid user to block" });
    }

    const [target] = await db
      .select({ id: user.id, name: user.name, image: user.image })
      .from(user)
      .where(eq(user.id, targetUserId))
      .limit(1);

    if (!target) {
      return res.status(404).json({ error: "User not found" });
    }

    await db
      .insert(blockedUser)
      .values({
        id: `${currentUserId}__${targetUserId}`,
        blockerId: currentUserId,
        blockedId: targetUserId,
      })
      .onConflictDoNothing();

    return res.json({
      blocked: true,
      user: {
        id: target.id,
        name: typeof target.name === "string" ? target.name.trim() : "Textlio User",
        image:
          typeof target.image === "string" && target.image.trim()
            ? target.image.trim()
            : null,
      },
    });
  } catch (error) {
    console.error("Block user failed:", error);
    return res.status(500).json({ error: "Could not block user" });
  }
});

app.delete("/blocks/:targetUserId", async (req, res) => {
  try {
    const sessionData = await getVerifiedSession(req, res);
    if (!sessionData) return;

    const currentUserId = sessionData.user.id;
    const targetUserId = String(req.params.targetUserId || "").trim();
    if (!targetUserId) {
      return res.status(400).json({ error: "Invalid user ID" });
    }

    await db
      .delete(blockedUser)
      .where(
        and(
          eq(blockedUser.blockerId, currentUserId),
          eq(blockedUser.blockedId, targetUserId)
        )
      );

    return res.json({ blocked: false, targetUserId });
  } catch (error) {
    console.error("Unblock user failed:", error);
    return res.status(500).json({ error: "Could not unblock user" });
  }
});

// Self-service authenticated account deletion with password verification and full media/Stream cleanup
app.delete("/account", async (req, res) => {
  try {
    const sessionData = await getVerifiedSession(req, res);
    if (!sessionData) return;

    const userId = sessionData.user.id;
    const confirmation =
      typeof req.body?.confirmation === "string" ? req.body.confirmation.trim() : "";
    if (confirmation !== "DELETE") {
      return res.status(400).json({
        error: "Type DELETE to confirm account deletion",
      });
    }

    const [credAccount] = await db
      .select({ id: account.id, password: account.password })
      .from(account)
      .where(and(eq(account.userId, userId), eq(account.providerId, "credential")))
      .limit(1);

    if (credAccount?.password) {
      const providedPassword =
        typeof req.body?.password === "string" ? req.body.password : "";
      if (!providedPassword) {
        return res.status(400).json({
          error: "Enter your current password to delete your account",
        });
      }
      const passwordMatches = await verifyPassword({
        hash: credAccount.password,
        password: providedPassword,
      });
      if (!passwordMatches) {
        return res.status(401).json({
          error: "Incorrect password. Check your current password and try again.",
        });
      }
    }

    const [statusRows, trackRows, assetRows] = await Promise.all([
      db
        .select({ mediaUrl: userStatus.mediaUrl })
        .from(userStatus)
        .where(eq(userStatus.userId, userId)),
      db
        .select({ audioUrl: musicTrack.audioUrl })
        .from(musicTrack)
        .where(eq(musicTrack.userId, userId)),
      db
        .select({ filename: mediaAsset.filename })
        .from(mediaAsset)
        .where(eq(mediaAsset.userId, userId)),
    ]);

    const mediaUrls = [
      ...statusRows.map((row) => row.mediaUrl).filter(Boolean),
      ...trackRows.map((row) => row.audioUrl).filter(Boolean),
    ];

    const filenamesToClean = new Set(
      assetRows.map((row) => row.filename).filter(Boolean)
    );

    const fileCleanups = [];
    for (const rawUrl of mediaUrls) {
      const cleanUrl = String(rawUrl).split("?")[0];
      const file = path.basename(cleanUrl);
      if (!file) continue;
      if (cleanUrl.includes("/uploads/r2/")) {
        fileCleanups.push(deleteFromR2(`media/${file}`).catch(() => {}));
      } else if (cleanUrl.includes("/uploads/media/")) {
        filenamesToClean.add(file);
      }
    }

    for (const file of filenamesToClean) {
      fileCleanups.push(fs.unlink(path.join(MEDIA_DIR, file)).catch(() => {}));
      fileCleanups.push(deleteFromR2(`media/${file}`).catch(() => {}));
    }

    if (sessionData.user.image) {
      fileCleanups.push(removePreviousLocalAvatar(sessionData.user.image, userId));
    }

    await Promise.allSettled(fileCleanups);

    if (process.env.STREAM_API_KEY?.trim() && process.env.STREAM_API_SECRET?.trim()) {
      try {
        await streamClient.deleteUsers({
          user_ids: [userId],
          user: "pruning",
          messages: "pruning",
          conversations: "keep",
          calls: "soft",
        });
      } catch (streamErr) {
        const msg = streamErr instanceof Error ? streamErr.message : String(streamErr);
        console.warn("Stream user cleanup warning during account deletion:", msg);
      }
    }

    // Deleting user cascades sessions, accounts, blocks, archived chats, statuses, music, reminders, media_asset
    const [deletedUser] = await db
      .delete(user)
      .where(eq(user.id, userId))
      .returning({ id: user.id });

    if (!deletedUser) {
      return res.status(404).json({ error: "Account not found" });
    }

    return res.json({ deleted: true, userId });
  } catch (error) {
    console.error("Account deletion failed:", error);
    return res.status(500).json({ error: "Could not delete account" });
  }
});

// Authenticated user-discovery endpoint backed by Neon PostgreSQL + Drizzle
app.get("/users", async (req, res) => {
  try {
    const sessionData = await getVerifiedSession(req, res);
    if (!sessionData) {
      return;
    }

    const limit = parseBoundedInt(req.query.limit, 50, 1, 100);
    const offset = parseBoundedInt(req.query.offset, 0, 0, 10000);
    const rawSearch =
      typeof req.query.q === "string" ? req.query.q.trim() : "";

    const conditions = [ne(user.id, sessionData.user.id)];
    if (rawSearch) {
      const normalizedSearch = rawSearch.replace(/^@/, "");
      const escapedName = rawSearch.replace(/[\\%_]/g, "\\$&");
      const escapedHandle = normalizedSearch.replace(/[\\%_]/g, "\\$&");
      conditions.push(
        or(
          ilike(user.name, `%${escapedName}%`),
          ilike(user.username, `%${escapedHandle}%`)
        )
      );
    }

    const rows = await db
      .select({
        id: user.id,
        name: user.name,
        username: user.username,
        about: user.about,
        image: user.image,
        phone: user.phone,
      })
      .from(user)
      .where(and(...conditions))
      .orderBy(asc(user.name), asc(user.id))
      .limit(limit)
      .offset(offset);

    const users = rows.map((row) => ({
      id: row.id,
      name: typeof row.name === "string" ? row.name.trim() : "",
      username:
        typeof row.username === "string" && row.username.trim()
          ? row.username.trim()
          : null,
      about:
        typeof row.about === "string" && row.about.trim()
          ? row.about.trim()
          : null,
      image:
        typeof row.image === "string" && row.image.trim()
          ? row.image.trim()
          : null,
      phone:
        typeof row.phone === "string" && row.phone.trim()
          ? row.phone.trim()
          : null,
    }));

    return res.json({ users });
  } catch (error) {
    console.error("User discovery failed:", error);
    return res.status(500).json({
      error: "Could not load users",
    });
  }
});

// Single user public profile lookup for Chat Info / Contact Details
app.get("/users/:targetUserId", async (req, res) => {
  try {
    const sessionData = await getVerifiedSession(req, res);
    if (!sessionData) return;

    const targetUserId = String(req.params.targetUserId || "").trim();
    if (!targetUserId) {
      return res.status(400).json({ error: "Invalid user ID" });
    }

    const [row] = await db
      .select({
        id: user.id,
        name: user.name,
        username: user.username,
        about: user.about,
        image: user.image,
        phone: user.phone,
        createdAt: user.createdAt,
      })
      .from(user)
      .where(eq(user.id, targetUserId))
      .limit(1);

    if (!row) {
      return res.status(404).json({ error: "User not found" });
    }

    return res.json({
      user: {
        id: row.id,
        name: typeof row.name === "string" && row.name.trim() ? row.name.trim() : "Textlio User",
        username:
          typeof row.username === "string" && row.username.trim()
            ? row.username.trim()
            : null,
        about:
          typeof row.about === "string" && row.about.trim()
            ? row.about.trim()
            : null,
        image:
          typeof row.image === "string" && row.image.trim()
            ? row.image.trim()
            : null,
        phone:
          typeof row.phone === "string" && row.phone.trim()
            ? row.phone.trim()
            : null,
        joinedAt: row.createdAt,
      },
    });
  } catch (error) {
    console.error("User lookup failed:", error);
    return res.status(500).json({ error: "Could not load user details" });
  }
});

// Archived chats per user
app.get("/archived-chats", async (req, res) => {
  try {
    const sessionData = await getVerifiedSession(req, res);
    if (!sessionData) return;

    const rows = await db
      .select({
        channelCid: archivedChat.channelCid,
        archivedAt: archivedChat.archivedAt,
      })
      .from(archivedChat)
      .where(eq(archivedChat.userId, sessionData.user.id))
      .orderBy(desc(archivedChat.archivedAt));

    return res.json({
      archivedCids: rows.map((r) => r.channelCid),
      items: rows,
    });
  } catch (error) {
    console.error("Fetch archived chats failed:", error);
    return res.status(500).json({ error: "Could not load archived chats" });
  }
});

app.post("/archived-chats", async (req, res) => {
  try {
    const sessionData = await getVerifiedSession(req, res);
    if (!sessionData) return;

    const channelCid =
      typeof req.body?.channelCid === "string" ? req.body.channelCid.trim() : "";
    if (!channelCid) {
      return res.status(400).json({ error: "Invalid channel CID" });
    }

    await db
      .insert(archivedChat)
      .values({
        id: `${sessionData.user.id}__${channelCid}`,
        userId: sessionData.user.id,
        channelCid,
      })
      .onConflictDoNothing();

    return res.json({ archived: true, channelCid });
  } catch (error) {
    console.error("Archive chat failed:", error);
    return res.status(500).json({ error: "Could not archive chat" });
  }
});

app.delete("/archived-chats/:cid", async (req, res) => {
  try {
    const sessionData = await getVerifiedSession(req, res);
    if (!sessionData) return;

    const channelCid = decodeURIComponent(String(req.params.cid || "")).trim();
    if (!channelCid) {
      return res.status(400).json({ error: "Invalid channel CID" });
    }

    await db
      .delete(archivedChat)
      .where(
        and(
          eq(archivedChat.userId, sessionData.user.id),
          eq(archivedChat.channelCid, channelCid)
        )
      );

    return res.json({ archived: false, channelCid });
  } catch (error) {
    console.error("Unarchive chat failed:", error);
    return res.status(500).json({ error: "Could not unarchive chat" });
  }
});

// Real-time user statuses (text, image, video with 24h / 48h / 72h expiry + music)
app.get("/statuses", async (req, res) => {
  try {
    const sessionData = await getVerifiedSession(req, res);
    if (!sessionData) return;

    const now = new Date();
    const myId = sessionData.user.id;
    const blockRows = await db
      .select({
        blockerId: blockedUser.blockerId,
        blockedId: blockedUser.blockedId,
      })
      .from(blockedUser)
      .where(
        or(eq(blockedUser.blockerId, myId), eq(blockedUser.blockedId, myId))
      );

    const hiddenUserIds = Array.from(
      new Set(
        blockRows
          .map((row) => (row.blockerId === myId ? row.blockedId : row.blockerId))
          .filter(Boolean)
      )
    );

    const whereCond = hiddenUserIds.length
      ? and(gt(userStatus.expiresAt, now), notInArray(userStatus.userId, hiddenUserIds))
      : gt(userStatus.expiresAt, now);

    const rows = await db
      .select({
        id: userStatus.id,
        userId: userStatus.userId,
        userName: user.name,
        userImage: user.image,
        mediaType: userStatus.mediaType,
        textContent: userStatus.textContent,
        mediaUrl: userStatus.mediaUrl,
        bgColor: userStatus.bgColor,
        musicTitle: userStatus.musicTitle,
        musicArtist: userStatus.musicArtist,
        musicUrl: userStatus.musicUrl,
        durationHours: userStatus.durationHours,
        expiresAt: userStatus.expiresAt,
        createdAt: userStatus.createdAt,
      })
      .from(userStatus)
      .innerJoin(user, eq(userStatus.userId, user.id))
      .where(whereCond)
      .orderBy(desc(userStatus.createdAt))
      .limit(120);

    return res.json({
      statuses: rows.map((row) => ({
        ...row,
        userName:
          typeof row.userName === "string" && row.userName.trim()
            ? row.userName.trim()
            : "Textlio User",
      })),
    });
  } catch (error) {
    console.error("Fetch statuses failed:", error);
    return res.status(500).json({ error: "Could not load statuses" });
  }
});

app.post("/statuses", async (req, res) => {
  try {
    const sessionData = await getVerifiedSession(req, res);
    if (!sessionData) return;

    const mediaType =
      typeof req.body?.mediaType === "string" ? req.body.mediaType.trim() : "";
    if (!["text", "image", "video"].includes(mediaType)) {
      return res.status(400).json({ error: "Status must be text, image, or video" });
    }

    const rawDuration = Number(req.body?.durationHours);
    const durationHours = [24, 48, 72].includes(rawDuration) ? rawDuration : 24;

    const textContent =
      typeof req.body?.textContent === "string" ? req.body.textContent.trim() : "";
    const mediaUrl =
      typeof req.body?.mediaUrl === "string" ? req.body.mediaUrl.trim() : "";

    if (mediaType === "text" && !textContent) {
      return res.status(400).json({ error: "Enter text for your status" });
    }
    if ((mediaType === "image" || mediaType === "video") && !mediaUrl) {
      return res.status(400).json({ error: "Media file URL is required" });
    }

    const bgColor =
      typeof req.body?.bgColor === "string" && req.body.bgColor.trim()
        ? req.body.bgColor.trim()
        : "#6C5CE7";
    const musicTitle =
      typeof req.body?.musicTitle === "string" && req.body.musicTitle.trim()
        ? req.body.musicTitle.trim()
        : null;
    const musicArtist =
      typeof req.body?.musicArtist === "string" && req.body.musicArtist.trim()
        ? req.body.musicArtist.trim()
        : null;
    const musicUrl =
      typeof req.body?.musicUrl === "string" && req.body.musicUrl.trim()
        ? req.body.musicUrl.trim()
        : null;

    const now = new Date();
    const expiresAt = new Date(now.getTime() + durationHours * 3600 * 1000);
    const id = crypto.randomUUID();

    const [created] = await db
      .insert(userStatus)
      .values({
        id,
        userId: sessionData.user.id,
        mediaType,
        textContent: textContent || null,
        mediaUrl: mediaUrl || null,
        bgColor,
        musicTitle,
        musicArtist,
        musicUrl,
        durationHours,
        expiresAt,
      })
      .returning();

    return res.status(201).json({
      status: {
        ...created,
        userName: sessionData.user.name?.trim() || "Textlio User",
        userImage: sessionData.user.image ?? null,
      },
    });
  } catch (error) {
    console.error("Create status failed:", error);
    return res.status(500).json({ error: "Could not publish status" });
  }
});

app.delete("/statuses/:id", async (req, res) => {
  try {
    const sessionData = await getVerifiedSession(req, res);
    if (!sessionData) return;

    const statusId = String(req.params.id || "").trim();
    if (!statusId) {
      return res.status(400).json({ error: "Invalid status ID" });
    }

    const [deleted] = await db
      .delete(userStatus)
      .where(
        and(
          eq(userStatus.id, statusId),
          eq(userStatus.userId, sessionData.user.id)
        )
      )
      .returning();

    if (deleted?.mediaUrl) {
      const cleanUrl = deleted.mediaUrl.split("?")[0];
      const file = path.basename(cleanUrl);
      await db.delete(mediaAsset).where(eq(mediaAsset.filename, file)).catch(() => {});
      if (cleanUrl.includes("/uploads/r2/")) {
        await deleteFromR2(`media/${file}`);
      } else if (cleanUrl.includes("/uploads/media/")) {
        await fs.unlink(path.join(MEDIA_DIR, file)).catch(() => {});
      }
    }

    return res.json({ deleted: Boolean(deleted), id: statusId });
  } catch (error) {
    console.error("Delete status failed:", error);
    return res.status(500).json({ error: "Could not delete status" });
  }
});

// Real-time online music search + personal user music library
app.get("/music/search", async (req, res) => {
  try {
    const sessionData = await getVerifiedSession(req, res);
    if (!sessionData) return;

    const rawQuery =
      typeof req.query.q === "string" && req.query.q.trim()
        ? req.query.q.trim()
        : "lofi chill beats";

    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(
      rawQuery
    )}&media=music&entity=song&limit=25`;

    const response = await fetch(url);
    if (!response.ok) {
      return res.status(502).json({ error: "Online music catalog unavailable" });
    }

    const data = await response.json();
    const results = Array.isArray(data?.results) ? data.results : [];
    const tracks = results
      .filter((item) => typeof item?.previewUrl === "string" && item.previewUrl.trim())
      .map((item) => ({
        id: `online-${item.trackId ?? crypto.randomUUID()}`,
        title: String(item.trackName || "Untitled Track").trim(),
        artist: String(item.artistName || "Unknown Artist").trim(),
        sourceType: "online",
        audioUrl: String(item.previewUrl).trim(),
        coverUrl:
          typeof item.artworkUrl100 === "string"
            ? item.artworkUrl100.replace("100x100", "300x300")
            : null,
        durationSec:
          typeof item.trackTimeMillis === "number"
            ? Math.min(30, Math.round(item.trackTimeMillis / 1000))
            : 30,
      }));

    return res.json({ tracks });
  } catch (error) {
    console.error("Music search failed:", error);
    return res.status(500).json({ error: "Could not search online music" });
  }
});

app.get("/music/library", async (req, res) => {
  try {
    const sessionData = await getVerifiedSession(req, res);
    if (!sessionData) return;

    const rows = await db
      .select()
      .from(musicTrack)
      .where(eq(musicTrack.userId, sessionData.user.id))
      .orderBy(desc(musicTrack.createdAt));

    return res.json({ tracks: rows });
  } catch (error) {
    console.error("Load music library failed:", error);
    return res.status(500).json({ error: "Could not load music library" });
  }
});

app.post("/music/library", async (req, res) => {
  try {
    const sessionData = await getVerifiedSession(req, res);
    if (!sessionData) return;

    const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
    const artist =
      typeof req.body?.artist === "string" && req.body.artist.trim()
        ? req.body.artist.trim()
        : sessionData.user.name?.trim() || "My Library";
    const audioUrl =
      typeof req.body?.audioUrl === "string" ? req.body.audioUrl.trim() : "";
    const sourceType =
      req.body?.sourceType === "online" ? "online" : "library";

    if (!title || !audioUrl) {
      return res.status(400).json({ error: "Track title and audio URL are required" });
    }

    const [created] = await db
      .insert(musicTrack)
      .values({
        id: crypto.randomUUID(),
        userId: sessionData.user.id,
        title,
        artist,
        sourceType,
        audioUrl,
        coverUrl:
          typeof req.body?.coverUrl === "string" && req.body.coverUrl.trim()
            ? req.body.coverUrl.trim()
            : null,
        durationSec:
          typeof req.body?.durationSec === "number" && req.body.durationSec > 0
            ? Math.round(req.body.durationSec)
            : null,
      })
      .returning();

    return res.status(201).json({ track: created });
  } catch (error) {
    console.error("Save music track failed:", error);
    return res.status(500).json({ error: "Could not save track to library" });
  }
});

app.delete("/music/library/:id", async (req, res) => {
  try {
    const sessionData = await getVerifiedSession(req, res);
    if (!sessionData) return;

    const id = String(req.params.id || "").trim();
    const [deleted] = await db
      .delete(musicTrack)
      .where(and(eq(musicTrack.id, id), eq(musicTrack.userId, sessionData.user.id)))
      .returning();

    if (deleted?.audioUrl) {
      const cleanUrl = deleted.audioUrl.split("?")[0];
      const file = path.basename(cleanUrl);
      await db.delete(mediaAsset).where(eq(mediaAsset.filename, file)).catch(() => {});
      if (cleanUrl.includes("/uploads/r2/")) {
        await deleteFromR2(`media/${file}`);
      } else if (cleanUrl.includes("/uploads/media/")) {
        await fs.unlink(path.join(MEDIA_DIR, file)).catch(() => {});
      }
    }

    return res.json({ deleted: Boolean(deleted), id });
  } catch (error) {
    console.error("Delete music track failed:", error);
    return res.status(500).json({ error: "Could not remove track" });
  }
});

// Chat book & event selection reminders
app.get("/reminders", async (req, res) => {
  try {
    const sessionData = await getVerifiedSession(req, res);
    if (!sessionData) return;

    const channelCid =
      typeof req.query.channelCid === "string" ? req.query.channelCid.trim() : "";

    const rows = channelCid
      ? await db
          .select()
          .from(chatReminder)
          .where(eq(chatReminder.channelCid, channelCid))
          .orderBy(asc(chatReminder.remindAt))
      : await db
          .select()
          .from(chatReminder)
          .where(eq(chatReminder.creatorId, sessionData.user.id))
          .orderBy(asc(chatReminder.remindAt));

    return res.json({ reminders: rows });
  } catch (error) {
    console.error("Fetch reminders failed:", error);
    return res.status(500).json({ error: "Could not load reminders" });
  }
});

app.post("/reminders", async (req, res) => {
  try {
    const sessionData = await getVerifiedSession(req, res);
    if (!sessionData) return;

    const channelCid =
      typeof req.body?.channelCid === "string" ? req.body.channelCid.trim() : "";
    const reminderType = req.body?.reminderType === "book" ? "book" : "event";
    const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
    const notes =
      typeof req.body?.notes === "string" && req.body.notes.trim()
        ? req.body.notes.trim()
        : null;
    const rawRemindAt = req.body?.remindAt;
    const parsedDate = rawRemindAt ? new Date(rawRemindAt) : null;

    if (!channelCid || !title) {
      return res.status(400).json({ error: "Channel and reminder title are required" });
    }
    if (!parsedDate || Number.isNaN(parsedDate.getTime())) {
      return res.status(400).json({ error: "Valid reminder date and time are required" });
    }

    const [created] = await db
      .insert(chatReminder)
      .values({
        id: crypto.randomUUID(),
        channelCid,
        creatorId: sessionData.user.id,
        reminderType,
        title,
        notes,
        remindAt: parsedDate,
        completed: false,
      })
      .returning();

    return res.status(201).json({ reminder: created });
  } catch (error) {
    console.error("Create reminder failed:", error);
    return res.status(500).json({ error: "Could not save reminder" });
  }
});

app.patch("/reminders/:id", async (req, res) => {
  try {
    const sessionData = await getVerifiedSession(req, res);
    if (!sessionData) return;

    const id = String(req.params.id || "").trim();
    const completed = Boolean(req.body?.completed);

    const [updated] = await db
      .update(chatReminder)
      .set({ completed })
      .where(eq(chatReminder.id, id))
      .returning();

    if (!updated) {
      return res.status(404).json({ error: "Reminder not found" });
    }

    return res.json({ reminder: updated });
  } catch (error) {
    console.error("Update reminder failed:", error);
    return res.status(500).json({ error: "Could not update reminder" });
  }
});

app.delete("/reminders/:id", async (req, res) => {
  try {
    const sessionData = await getVerifiedSession(req, res);
    if (!sessionData) return;

    const id = String(req.params.id || "").trim();
    const [deleted] = await db
      .delete(chatReminder)
      .where(
        and(
          eq(chatReminder.id, id),
          eq(chatReminder.creatorId, sessionData.user.id)
        )
      )
      .returning();

    return res.json({ deleted: Boolean(deleted), id });
  } catch (error) {
    console.error("Delete reminder failed:", error);
    return res.status(500).json({ error: "Could not delete reminder" });
  }
});

// Texalo AI multimodal assistant endpoint (Gemini primary + Groq automatic backup)
const TEXALO_AI_SYSTEM_PROMPTS = {
  talk: "You are Texalo AI, a warm, perceptive, human-like assistant built into the Textlio messaging app. Think carefully before answering, explain clearly with natural warmth and reasoning, ask thoughtful clarifying points when helpful, and keep formatting clean for mobile reading.",
  write_message:
    "You are Texalo AI inside Textlio, helping the user write, reply to, or polish chat messages. Provide natural, emotionally aware, ready-to-send message drafts matching the requested tone.",
  study:
    "You are Texalo AI, an empathetic human tutor inside Textlio. Solve study and mathematics questions step by step so the student genuinely understands why each step works. Whenever a visual diagram, geometry figure, triangle, circle, graph, coordinate plane, chart, Venn diagram, or free-body diagram makes a math or science explanation clearer, include ONE clean self-contained <svg viewBox=\"0 0 360 240\" xmlns=\"http://www.w3.org/2000/svg\">...</svg> block in your reply (white rounded background #FFFFFF, crisp dark strokes #1E1B2E, purple highlights #6C5CE7, clear text labels, no scripts/images/external links), followed by your step-by-step explanation referencing the labels in that diagram. Format every worked solution exactly like this so the app can show it as step cards: an optional one-line restatement of the problem, then lines starting with \"**Step 1:** <short title>\", \"**Step 2:** <short title>\" and so on, each followed by the working for that step on its own lines, and finish with a line \"**Answer:** <final result>\". Write all math in plain Unicode (x², √(x+1), π, ÷, ×, ±, ≤, ≥, ∫, θ, fractions as (a)/(b)); never use LaTeX, backslashes or $ signs. For questions that are not calculations, answer normally with short paragraphs or bullet points.",
  notes:
    "You are Texalo AI, a skilled writing assistant inside Textlio. Help the user draft essays, emails, speeches, outlines, summaries, and polished notes.",
  image_gen:
    "You are Texalo AI visual creator inside Textlio. Create clear, visually appealing artwork or diagrams matching the user's description. When returning SVG artwork, output a single clean self-contained <svg viewBox=\"0 0 360 260\" xmlns=\"http://www.w3.org/2000/svg\">...</svg> block with rich colors, shapes, and labels, plus a brief friendly description.",
  video_gen:
    "You are Texalo AI video creator inside Textlio. Generate high-quality videos from text prompts or uploaded images/videos using the selected video generation model.",
  video_edit:
    "You are Texalo AI video assistant inside Textlio. Inspect uploaded videos accurately, describe what happens scene by scene, and provide actionable timestamped edit steps, pacing/color/music recommendations, and ready-to-post captions.",
};

app.get("/ai/models", async (req, res) => {
  try {
    const sessionData = await getVerifiedSession(req, res);
    if (!sessionData) return;

    return res.json(getAiModelsCatalog());
  } catch (error) {
    console.error("Load AI models catalog failed:", error);
    return res.status(500).json({ error: "Could not load AI models catalog" });
  }
});

function sanitizeExtractedSvg(rawReply) {
  if (typeof rawReply !== "string") {
    return { text: "", svgMarkup: null };
  }
  const svgMatch = /<svg[\s\S]*?<\/svg>/i.exec(rawReply);
  if (!svgMatch) {
    return { text: rawReply.trim(), svgMarkup: null };
  }
  const cleanedSvg = svgMatch[0]
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*')/gi, "");
  const textWithoutSvg = rawReply
    .replace(/```(?:svg|xml|html)?\s*<svg[\s\S]*?<\/svg>\s*```/gi, "")
    .replace(svgMatch[0], "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return {
    text: textWithoutSvg || "Here is the visual diagram I created for your question:",
    svgMarkup: cleanedSvg,
  };
}

function shouldAttachMathOrVisualDiagram(message, mode) {
  if (mode === "image_gen") return true;
  const lower = String(message || "").toLowerCase();
  if (mode === "study") {
    return /\b(triangle|circle|angle|square|rectangle|polygon|graph|plot|parabola|quadratic|slope|line|equation|pythagor|sin|cos|tan|area|perimeter|volume|radius|diameter|circumference|fraction|percent|diagram|draw|sketch|circuit|force|vector|venn|matrix|coordinate|axis|math|solve|calculate|algebra|geometry|calculus|trigonometry|physics)\b/.test(
      lower
    );
  }
  return /\b(diagram|draw|sketch|triangle|graph|parabola|circle|geometry|visual|chart|illustrat)\b/.test(
    lower
  );
}

async function loadMediaBufferFromUrl(mediaUrl) {
  if (!mediaUrl || typeof mediaUrl !== "string") return null;
  const cleanUrl = mediaUrl.split("?")[0];
  if (cleanUrl.includes("/uploads/media/")) {
    const file = path.basename(cleanUrl);
    try {
      return await fs.readFile(path.join(MEDIA_DIR, file));
    } catch {
      const dbRes = await pool
        .query(`SELECT "data" FROM "media_asset" WHERE "filename" = $1 LIMIT 1`, [file])
        .catch(() => null);
      if (dbRes?.rows?.[0]?.data) return dbRes.rows[0].data;
    }
  }
  if (cleanUrl.includes("/uploads/r2/")) {
    const file = path.basename(cleanUrl);
    const r2Res = await fetchFromR2({ key: `media/${file}` });
    if (r2Res && r2Res.ok) {
      return Buffer.from(await r2Res.arrayBuffer());
    }
    const dbRes = await pool
      .query(`SELECT "data" FROM "media_asset" WHERE "filename" = $1 LIMIT 1`, [file])
      .catch(() => null);
    if (dbRes?.rows?.[0]?.data) return dbRes.rows[0].data;
  }
  if (/^https?:\/\//i.test(mediaUrl)) {
    const res = await fetch(mediaUrl);
    if (res.ok) {
      return Buffer.from(await res.arrayBuffer());
    }
  }
  return null;
}

async function uploadBufferToGeminiFiles(aiClient, buffer, mimeType, ext = "mp4") {
  const tmpPath = path.join(
    os.tmpdir(),
    `texalo-gemini-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`
  );
  await fs.writeFile(tmpPath, buffer);
  try {
    let uploaded = await aiClient.files.upload({
      file: tmpPath,
      config: { mimeType },
    });
    const maxAttempts = 12;
    for (let i = 0; i < maxAttempts; i++) {
      if (uploaded?.state === "ACTIVE") break;
      if (uploaded?.state === "FAILED") {
        throw new Error("Gemini file processing failed");
      }
      await new Promise((r) => setTimeout(r, 1500));
      uploaded = await aiClient.files.get({ name: uploaded.name });
    }
    return uploaded;
  } finally {
    await fs.unlink(tmpPath).catch(() => {});
  }
}

async function callGroqBackup({ systemInstruction, history, prompt }) {
  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (!groqKey) return null;

  const messages = [
    { role: "system", content: systemInstruction },
    ...history.map((item) => ({
      role: item.role === "assistant" ? "assistant" : "user",
      content: item.text,
    })),
    { role: "user", content: prompt },
  ];

  const models = ["openai/gpt-oss-120b", "qwen/qwen3.8-27b", "openai/gpt-oss-20b"];
  for (const model of models) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 25_000);
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${groqKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          messages,
          temperature: 0.65,
          max_tokens: 1800,
        }),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (!res.ok) continue;
      const data = await res.json();
      const rawText = data?.choices?.[0]?.message?.content;
      if (typeof rawText === "string" && rawText.trim()) {
        // Strip hidden reasoning tags if a reasoning model includes <think>...</think>
        const cleaned = rawText.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
        if (cleaned) {
          return {
            rawText: cleaned,
            engine: "groq",
            modelLabel: `Groq Backup (${model.split("/").pop()})`,
          };
        }
      }
    } catch {
      // Try next Groq model
    }
  }
  return null;
}

registerAiHistoryRoutes(app, getVerifiedSession);

/**
 * Keeps a slow answer connected. Networks drop requests that stay silent, and
 * media can take minutes, so spaces are sent until the JSON is ready; JSON
 * allows them in front. Once they have started the status is already 200, so an
 * error also travels as the reply, which older app builds show as text.
 */
function keepAnswerAlive(res, conversationId) {
  const sendJson = res.json.bind(res);
  const timer = setInterval(() => {
    if (!res.headersSent) {
      res.status(200);
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Cache-Control", "no-store, no-transform");
    }
    res.write(" ");
  }, 8_000);
  res.on("close", () => clearInterval(timer));
  res.json = (body) => {
    clearInterval(timer);
    if (!res.headersSent) return sendJson(body);
    return res.end(
      JSON.stringify(body.error ? { reply: body.error, conversationId, ...body } : body)
    );
  };
}

app.post("/ai/chat", async (req, res) => {
  try {
    const sessionData = await getVerifiedSession(req, res);
    if (!sessionData) return;

    const message =
      typeof req.body?.message === "string" ? req.body.message.trim() : "";
    const inputImageBase64 =
      typeof req.body?.inputImageBase64 === "string"
        ? req.body.inputImageBase64.trim()
        : "";
    const inputImageMime =
      typeof req.body?.inputImageMime === "string" &&
      req.body.inputImageMime.trim()
        ? req.body.inputImageMime.trim().toLowerCase()
        : "image/jpeg";
    const inputImageUrl =
      typeof req.body?.inputImageUrl === "string"
        ? req.body.inputImageUrl.trim()
        : "";
    const inputVideoUrl =
      typeof req.body?.inputVideoUrl === "string"
        ? req.body.inputVideoUrl.trim()
        : "";
    const inputVideoMime =
      typeof req.body?.inputVideoMime === "string" &&
      req.body.inputVideoMime.trim()
        ? req.body.inputVideoMime.trim().toLowerCase()
        : "video/mp4";

    if (!message && !inputImageBase64 && !inputImageUrl && !inputVideoUrl) {
      return res.status(400).json({ error: "Please enter a message or attach media for Texalo AI" });
    }
    if (message.length > 4000) {
      return res.status(400).json({ error: "Message is too long (max 4000 characters)" });
    }

    const rawMode = typeof req.body?.mode === "string" ? req.body.mode : "talk";
    const mode = Object.prototype.hasOwnProperty.call(
      TEXALO_AI_SYSTEM_PROMPTS,
      rawMode
    )
      ? rawMode
      : "talk";

    // Current app versions save chats to the account. Older builds send their own
    // history instead and keep working as before.
    const saveChat = req.body?.saveChat === true;
    const conversationId =
      saveChat && typeof req.body?.conversationId === "string"
        ? req.body.conversationId.trim() || null
        : null;

    const selectedModel =
      typeof req.body?.selectedModel === "string" ? req.body.selectedModel : "";

    const previousInteractionId =
      !saveChat &&
      typeof req.body?.previousInteractionId === "string" &&
      req.body.previousInteractionId.trim()
        ? req.body.previousInteractionId.trim()
        : undefined;

    const draftText =
      typeof req.body?.draftText === "string" ? req.body.draftText.trim() : "";
    const contactName =
      typeof req.body?.contactName === "string"
        ? req.body.contactName.trim()
        : "";
    let history = Array.isArray(req.body?.history)
      ? req.body.history
          .slice(-8)
          .filter(
            (entry) =>
              entry &&
              (entry.role === "user" || entry.role === "assistant") &&
              typeof entry.text === "string" &&
              entry.text.trim()
          )
      : [];

    const userName = sessionData.user.name?.trim() || "friend";
    const contextParts = [];
    if (contactName) {
      contextParts.push(`The user is currently messaging "${contactName}".`);
    }
    if (draftText) {
      contextParts.push(`Current draft in their composer: "${draftText}".`);
    }

    const effectivePrompt =
      message ||
      (inputVideoUrl
        ? "Analyze this video and suggest creative edits, captions, and pacing improvements."
        : "Analyze this image clearly and helpfully.");

    let recallNote = "";
    let promptEmbedding = null;
    if (saveChat) {
      const context = await loadPromptContext({
        userId: sessionData.user.id,
        conversationId,
        prompt: effectivePrompt,
      });
      if (!context) return res.status(404).json({ error: "This chat was deleted" });
      history = context.history;
      promptEmbedding = context.promptEmbedding;
      recallNote = describeRecall(context.recalled);
    }

    const respond = async (payload) => {
      if (!saveChat) return res.json(payload);
      try {
        const saved = await saveExchange({
          userId: sessionData.user.id,
          conversationId,
          prompt: effectivePrompt,
          promptEmbedding,
          reply: payload.reply,
          mode,
          media: {
            imageUrl: payload.generatedImageUrl ?? undefined,
            videoUrl: payload.generatedVideoUrl ?? undefined,
            svgMarkup: payload.svgMarkup ?? undefined,
          },
        });
        return res.json({ ...payload, ...saved });
      } catch (saveErr) {
        // The answer is still useful even if it could not be stored.
        console.error("Saving AI chat failed:", saveErr);
        return res.json({ ...payload, conversationId, saveFailed: true });
      }
    };

    const wantsDiagram = shouldAttachMathOrVisualDiagram(effectivePrompt, mode);
    const systemInstruction = [
      TEXALO_AI_SYSTEM_PROMPTS[mode],
      wantsDiagram && mode !== "image_gen"
        ? 'IMPORTANT: Include a clean, accurate <svg viewBox="0 0 360 240" xmlns="http://www.w3.org/2000/svg">...</svg> diagram illustrating the math problem or concept with labeled dimensions, coordinates, or shapes, then explain step by step referencing those labels.'
        : "",
      `The signed-in user's name is ${userName}.`,
      ...contextParts,
      recallNote,
    ]
      .filter(Boolean)
      .join(" ");

    const geminiApiKey = process.env.GEMINI_API_KEY?.trim();
    const aiClient = geminiApiKey ? new GoogleGenAI({ apiKey: geminiApiKey }) : null;
    const aiBetaClient = geminiApiKey
      ? new GoogleGenAI({
          apiKey: geminiApiKey,
          httpOptions: { apiVersion: "v1beta", timeout: 180_000 },
        })
      : null;

    // 1. Resolve image bytes if inputImageBase64 or inputImageUrl is present
    let resolvedImageBase64 = inputImageBase64;
    if (!resolvedImageBase64 && inputImageUrl) {
      const imgBuf = await loadMediaBufferFromUrl(inputImageUrl);
      if (imgBuf?.length) {
        resolvedImageBase64 = imgBuf.toString("base64");
      }
    }

    // 1.5 Video generation
    const wantsGeneratedVideo =
      mode === "video_gen" ||
      (mode !== "study" &&
        mode !== "image_gen" &&
        !inputVideoUrl &&
        /\b(generate|create|make|render|animate)\s+(an?\s+)?(video|clip|animation|reel|movie)\b/i.test(
          effectivePrompt
        ));

    if (wantsGeneratedVideo) {
      keepAnswerAlive(res, conversationId);
      try {
        const video = await generateKieVideo({
          modelId: selectedModel,
          prompt: effectivePrompt,
          imageBase64: resolvedImageBase64 || undefined,
          imageMime: inputImageMime,
        });
        let finalVideoUrl = video.url;
        if (video.buffer?.length) {
          const stored = await storeUploadedMedia({
            req,
            userId: sessionData.user.id,
            buffer: video.buffer,
            filename: `ai-vid-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.mp4`,
            mimeType: video.mimeType,
          });
          finalVideoUrl = stored.url;
        }
        return respond({
          reply: `Here is your video for "${effectivePrompt}".`,
          generatedVideoUrl: finalVideoUrl,
          interactionId: null,
          engine: "texalo",
          modelLabel: video.modelLabel,
        });
      } catch (videoErr) {
        console.warn("Video generation failed:", videoErr?.message || videoErr);
        const known = videoErr instanceof MediaError;
        return res.status(known ? videoErr.status : 502).json({
          error: known ? videoErr.message : "The video could not be created. Please try again.",
        });
      }
    }

    // 2. Image generation: the chosen KIE model, then the free tools as a backup
    const wantsGeneratedImage =
      mode === "image_gen" ||
      (!inputVideoUrl &&
        mode !== "study" &&
        // A few describing words may sit between, as in "generate me a detailed image".
        /\b(generate|create|make|render|draw|design)\s+((?!(?:for|of|about|from|with|to|on|in|that|sure|captions?|messages?|descriptions?|text)\b)[\w'-]+\s+){0,4}(image|picture|photo|illustration|artwork|poster|logo|avatar|wallpaper|portrait|scene)\b/i.test(
          effectivePrompt
        ));

    if (wantsGeneratedImage) {
      keepAnswerAlive(res, conversationId);
      let backupNote = null;
      const plan = await planImage({
        aiClient,
        request: effectivePrompt,
        history,
        hasPhoto: Boolean(resolvedImageBase64),
      });
      if (isKieConfigured()) {
        try {
          const image = await generateKieImage({
            // Without a choice from the user, the planner's pick is used.
            modelId: selectedModel && selectedModel !== "auto" ? selectedModel : plan.model,
            prompt: plan.prompt,
            aspectRatio: plan.aspectRatio,
            imageBase64: resolvedImageBase64 || undefined,
            imageMime: inputImageMime,
          });
          let finalImageUrl = image.url;
          if (image.buffer?.length) {
            const ext = { "image/png": "png", "image/webp": "webp" }[image.mimeType] || "jpg";
            const stored = await storeUploadedMedia({
              req,
              userId: sessionData.user.id,
              buffer: image.buffer,
              filename: `ai-img-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`,
              mimeType: image.mimeType,
            });
            finalImageUrl = stored.url;
          }
          return respond({
            reply: `Here is the image I created for "${effectivePrompt}".`,
            generatedImageUrl: finalImageUrl,
            interactionId: null,
            engine: "texalo",
            modelLabel: image.modelLabel,
          });
        } catch (kieErr) {
          console.warn("KIE image failed, using the free backup:", kieErr?.message || kieErr);
          if (kieErr instanceof MediaError && kieErr.status === 413) {
            return res.status(kieErr.status).json({ error: kieErr.message });
          }
          backupNote = "The main image models were not available, so a free backup made this one.";
        }
      }

      if (aiBetaClient && resolvedImageBase64) {
        for (const imgModel of [
          "gemini-nano-banana-2.1",
          "gemini-nano-banana-3",
          "gemini-3.1-flash-lite-image",
        ]) {
          try {
            const inputPayload = resolvedImageBase64
              ? [
                  {
                    type: "image",
                    mime_type: inputImageMime,
                    data: resolvedImageBase64,
                  },
                  { type: "text", text: effectivePrompt },
                ]
              : effectivePrompt;

            const imgInteraction = await aiBetaClient.interactions.create({
              model: imgModel,
              input: inputPayload,
              response_modalities: ["text", "image"],
            });

            if (imgInteraction?.output_image?.data) {
              const imgMime =
                imgInteraction.output_image.mime_type || "image/png";
              const ext = imgMime.includes("jpeg") ? "jpg" : "png";
              const outBuffer = Buffer.from(
                imgInteraction.output_image.data,
                "base64"
              );
              const filename = `ai-img-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`;
              const stored = await storeUploadedMedia({
                req,
                userId: sessionData.user.id,
                buffer: outBuffer,
                filename,
                mimeType: imgMime,
              });
              return respond({
                reply:
                  imgInteraction.output_text?.trim() ||
                  "Here is the generated image.",
                generatedImageUrl: stored.url,
                interactionId: imgInteraction.id ?? null,
                engine: "texalo",
                modelLabel: "Texalo AI",
                imageGenNote: backupNote,
              });
            }
          } catch (imgErr) {
            console.warn(`Gemini image model ${imgModel} skipped:`, imgErr?.status || imgErr?.message);
          }
        }
      }

      // Real raster image generation via Cloudflare Workers AI (FLUX.1-schnell)
      let imagePromptForFlux = plan.prompt;
      if (resolvedImageBase64 && aiClient) {
        try {
          const describeRes = await aiClient.interactions.create({
            model: "gemini-3.5-flash-lite",
            input: [
              {
                type: "image",
                mime_type: inputImageMime,
                data: resolvedImageBase64,
              },
              {
                type: "text",
                text: `Write a vivid single-paragraph image generation prompt applying this request to the photo: "${effectivePrompt}". Return only the image prompt.`,
              },
            ],
          });
          if (describeRes?.output_text?.trim()) {
            imagePromptForFlux = describeRes.output_text.trim();
          }
        } catch {
          // Keep user's text prompt
        }
      }

      const fluxImage = await generateFreeImage(imagePromptForFlux);
      if (fluxImage) {
        const filename = `ai-img-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${fluxImage.ext}`;
        const stored = await storeUploadedMedia({
          req,
          userId: sessionData.user.id,
          buffer: fluxImage.buffer,
          filename,
          mimeType: fluxImage.mimeType,
        });
        return respond({
          reply: `Here is the image I created for "${effectivePrompt}".`,
          generatedImageUrl: stored.url,
          interactionId: null,
          engine: "texalo",
          modelLabel: "Texalo AI",
          imageGenNote: backupNote,
        });
      }
      if (mode === "image_gen") {
        return res.status(502).json({
          error: "The image could not be created right now. Please try again later.",
        });
      }
    }

    // 3. Video Input & Video Editing via Gemini Files API + Omni / Flash Video Understanding
    let uploadedGeminiVideo = null;
    if (aiClient && inputVideoUrl) {
      try {
        const videoBuf = await loadMediaBufferFromUrl(inputVideoUrl);
        if (videoBuf?.length) {
          const ext = MEDIA_MIME_TO_EXT[inputVideoMime] || "mp4";
          uploadedGeminiVideo = await uploadBufferToGeminiFiles(
            aiClient,
            videoBuf,
            inputVideoMime,
            ext
          );

          // Try Gemini Omni 1.2 Flash generative video editing first
          if (aiBetaClient && (mode === "video_edit" || /\b(edit|style|anime|change|remove|add|slow|cinematic|filter|transform)\b/i.test(effectivePrompt))) {
            try {
              const omniInput = [
                {
                  type: "video",
                  uri: uploadedGeminiVideo.uri,
                  mime_type: uploadedGeminiVideo.mimeType || inputVideoMime,
                },
                ...(resolvedImageBase64
                  ? [
                      {
                        type: "image",
                        mime_type: inputImageMime,
                        data: resolvedImageBase64,
                      },
                    ]
                  : []),
                { type: "text", text: effectivePrompt },
              ];
              const omniRes = await aiBetaClient.interactions.create({
                model: "gemini-omni-1.2-flash",
                input: omniInput,
                response_modalities: ["video", "text"],
              });

              const outVideo = omniRes?.output_video;
              if (outVideo?.data || outVideo?.uri) {
                let videoOutUrl = null;
                if (outVideo.data) {
                  const filename = `ai-vid-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.mp4`;
                  const stored = await storeUploadedMedia({
                    req,
                    userId: sessionData.user.id,
                    buffer: Buffer.from(outVideo.data, "base64"),
                    filename,
                    mimeType: outVideo.mime_type || "video/mp4",
                  });
                  videoOutUrl = stored.url;
                } else if (outVideo.uri) {
                  videoOutUrl = outVideo.uri;
                }
                if (videoOutUrl) {
                  return respond({
                    reply:
                      omniRes.output_text?.trim() ||
                      "Here is your edited video!",
                    generatedVideoUrl: videoOutUrl,
                    interactionId: omniRes.id ?? null,
                    engine: "gemini",
                    modelLabel: "Gemini Omni 1.2 Flash",
                  });
                }
              }
            } catch (omniErr) {
              console.warn("Gemini Omni video edit unavailable on current key tier:", omniErr?.status || omniErr?.message);
            }
          }
        }
      } catch (vidErr) {
        console.warn("Video upload to Gemini failed:", vidErr?.message || vidErr);
      }
    }

    // 4. Primary Gemini Reasoning / Multimodal / Math Diagram / Video Analysis
    if (aiClient) {
      const historyPrefix =
        !previousInteractionId && history.length > 0
          ? `${history
              .map(
                (item) =>
                  `${item.role === "user" ? "User" : "Texalo AI"}: ${item.text}`
              )
              .join("\n")}\nUser: ${effectivePrompt}`
          : effectivePrompt;

      const textForModel =
        uploadedGeminiVideo && mode === "video_edit"
          ? `${historyPrefix}\n\n[Note: Inspect this video closely frame-by-frame and provide concrete timestamped editing instructions, filter/color settings, audio/music sync cues, and captions.]`
          : historyPrefix;

      const multimodalInput =
        resolvedImageBase64 || uploadedGeminiVideo
          ? [
              ...(resolvedImageBase64
                ? [
                    {
                      type: "image",
                      mime_type: inputImageMime,
                      data: resolvedImageBase64,
                    },
                  ]
                : []),
              ...(uploadedGeminiVideo
                ? [
                    {
                      type: "video",
                      uri: uploadedGeminiVideo.uri,
                      mime_type: uploadedGeminiVideo.mimeType || inputVideoMime,
                    },
                  ]
                : []),
              { type: "text", text: textForModel },
            ]
          : textForModel;

      const textModels = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-4-hydrogen"];
      for (const modelName of textModels) {
        try {
          const interaction = await aiClient.interactions.create({
            model: modelName,
            input: multimodalInput,
            system_instruction: systemInstruction,
            ...(previousInteractionId && !resolvedImageBase64 && !uploadedGeminiVideo
              ? { previous_interaction_id: previousInteractionId }
              : {}),
          });

          const rawOut =
            typeof interaction?.output_text === "string" &&
            interaction.output_text.trim()
              ? interaction.output_text.trim()
              : "";

          if (rawOut) {
            const { text, svgMarkup } = sanitizeExtractedSvg(rawOut);
            return respond({
              reply: text,
              svgMarkup,
              interactionId: interaction.id ?? null,
              engine: "gemini",
              modelLabel: "Texalo AI",
            });
          }
        } catch (modelErr) {
          console.warn(
            `Gemini ${modelName} failed (${modelErr?.status || "err"}):`,
            modelErr?.message || modelErr
          );
        }
      }
    }

    // 5. Automatic Groq Backup when Gemini is overloaded or unavailable
    const groqPrompt =
      resolvedImageBase64 || uploadedGeminiVideo
        ? `${effectivePrompt}\n\n(Note: User attached ${uploadedGeminiVideo ? "a video" : "an image"}, but multimodal Gemini vision is currently overloaded. Provide helpful guidance based on the user's text request.)`
        : effectivePrompt;

    const groqRes = await callGroqBackup({
      systemInstruction,
      history,
      prompt: groqPrompt,
    });

    if (groqRes) {
      const { text, svgMarkup } = sanitizeExtractedSvg(groqRes.rawText);
      return respond({
        reply: text,
        svgMarkup,
        interactionId: null,
        engine: groqRes.engine,
        modelLabel: "Texalo AI",
      });
    }

    return res.status(503).json({
      error: "Both Gemini and Groq AI services are temporarily busy. Please try again in a moment.",
    });
  } catch (error) {
    console.error("Texalo AI chat failed:", error);
    return res.status(500).json({ error: "Texalo AI could not respond right now" });
  }
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Stream token server running on port ${PORT}`);
  // Pre-warm Neon PostgreSQL connection so initial auth requests do not hit cold start delay.
  pool.query("SELECT 1").catch((err) => {
    console.warn("Initial Neon DB warm-up pending:", err?.code || err?.message || err);
  });
});
