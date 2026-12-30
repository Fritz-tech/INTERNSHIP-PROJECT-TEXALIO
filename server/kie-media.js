/**
 * Paid AI media for Texalo AI through KIE (https://kie.ai).
 *
 * Only the models listed here can be used. Anything else a client asks for
 * falls back to the first model of that kind, so a request can never reach a
 * more expensive one. Sizes and lengths are fixed here to keep the cost of
 * each request known. Needs KIE_API_KEY.
 */
import crypto from "node:crypto";

import { MediaError } from "./free-media.js";

const KIE_API_BASE = "https://api.kie.ai";
const KIE_UPLOAD_BASE = "https://kieai.redpandaai.co";
const POLL_MS = 3_000;
const IMAGE_DEADLINE_MS = 240_000;
const VIDEO_DEADLINE_MS = 360_000;
// A model that has not answered by now gets company from the next one.
const SLOW_IMAGE_MS = 75_000;
const IMAGE_MAX_BYTES = 10 * 1024 * 1024;
const VIDEO_SECONDS = 5;

const IMAGE_MODELS = [
  {
    id: "nano-banana-3",
    name: "Nano Banana 3",
    provider: "Google",
    promptMax: 20_000,
    request: (prompt, imageUrl, aspectRatio) => ({
      model: "nano-banana-3",
      input: {
        prompt,
        ...(imageUrl ? { image_input: [imageUrl] } : {}),
        aspect_ratio: aspectRatio ?? "auto",
        resolution: "1K",
      },
    }),
  },
  {
    id: "seedream-5-5",
    name: "Seedream 5.5",
    provider: "ByteDance",
    promptMax: 5_000,
    // 1.5K costs the same as 1K.
    request: (prompt, imageUrl, aspectRatio) =>
      imageUrl
        ? {
            model: "seedream/5-5-image-to-image",
            input: { prompt, image_urls: [imageUrl], aspect_ratio: "auto", size: "1.5K" },
          }
        : {
            model: "seedream/5-5-text-to-image",
            input: { prompt, aspect_ratio: aspectRatio ?? "1:1", size: "1.5K" },
          },
  },
  {
    id: "muse-image-2-0",
    name: "Muse Image 2.0",
    provider: "Meta",
    promptMax: 31_000,
    // 2K costs the same as 1K.
    request: (prompt, imageUrl, aspectRatio) => ({
      model: "muse/image-2-0",
      input: {
        prompt: imageUrl ? `Edit @Image1. ${prompt}` : prompt,
        ...(imageUrl ? { images: [imageUrl] } : {}),
        aspect_ratio: imageUrl ? "auto" : (aspectRatio ?? "1:1"),
        resolution: "2K",
        output_format: "jpeg",
      },
    }),
  },
];

/** Shown first in the app: the server picks the image model for each request. */
const AUTO_MODEL = { id: "auto", name: "Auto", provider: "Texalo" };

const VIDEO_MODELS = [
  {
    id: "gemini-omni-flash-1-2",
    name: "Gemini Omni Flash 1.2",
    provider: "Google",
    promptMax: 20_000,
    request: (prompt, imageUrl) => ({
      model: "google/gemini-omni-flash-1-2",
      input: {
        prompt,
        ...(imageUrl ? { first_frame_url: imageUrl } : {}),
        duration: VIDEO_SECONDS,
        aspect_ratio: imageUrl ? "auto" : "9:16",
        // 4 credits a second instead of 9 at 720p.
        resolution: "360p",
      },
    }),
  },
  {
    id: "muse-video-2-0",
    name: "Muse Video 2.0",
    provider: "Meta",
    promptMax: 31_000,
    request: (prompt, imageUrl) => ({
      model: "muse/video-2-0",
      input: {
        prompt: imageUrl ? `Use @Image1 as the first frame. ${prompt}` : prompt,
        ...(imageUrl ? { reference_images: [imageUrl] } : {}),
        duration: VIDEO_SECONDS,
        ratio: imageUrl ? "auto" : "9:16",
        resolution: "720p",
      },
    }),
  },
];

function getKey() {
  return process.env.KIE_API_KEY?.trim() || "";
}

export function isKieConfigured() {
  return Boolean(getKey());
}

function describe(category) {
  return ({ id, name, provider }) => ({
    id,
    name,
    provider,
    category,
    supportsImageInput: true,
    featured: true,
  });
}

/** Same shape older app builds already expect from GET /ai/models. */
export function getAiModelsCatalog() {
  const images = [AUTO_MODEL, ...IMAGE_MODELS].map(describe("image"));
  const videos = VIDEO_MODELS.map(describe("video"));
  return {
    configured: isKieConfigured(),
    featuredImageModels: images,
    featuredVideoModels: videos,
    catalogImageModels: images,
    catalogVideoModels: videos,
  };
}

function kieFailure(code, kind) {
  if (code === 401 || code === 403) {
    return new MediaError(`AI ${kind}s are not set up correctly on the server yet.`, 503);
  }
  if (code === 402 || code === 433) {
    return new MediaError(`AI ${kind} credits have run out. Please try again later.`, 503);
  }
  if (code === 429 || code === 455) {
    return new MediaError(`The ${kind} service is busy. Please try again in a few minutes.`, 429);
  }
  return new MediaError(`The ${kind} could not be created. Try describing it differently.`);
}

async function kieJson(url, init, timeoutMs) {
  const res = await fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${getKey()}`, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(timeoutMs),
  });
  const body = await res.json().catch(() => null);
  // KIE reports most failures in the body while the HTTP status stays 200.
  return { code: body?.code ?? res.status, msg: body?.msg, data: body?.data };
}

async function uploadInputImage(imageBase64, mimeType, kind) {
  const ext = { "image/png": "png", "image/webp": "webp" }[mimeType] || "jpg";
  const type = ext === "jpg" ? "image/jpeg" : mimeType;
  const { code, msg, data } = await kieJson(
    `${KIE_UPLOAD_BASE}/api/file-base64-upload`,
    {
      method: "POST",
      body: JSON.stringify({
        base64Data: `data:${type};base64,${imageBase64}`,
        uploadPath: "images/user-uploads",
        fileName: `input-${crypto.randomUUID()}.${ext}`,
      }),
    },
    45_000
  );
  if (code !== 200 || !data?.downloadUrl) {
    console.warn("KIE photo upload failed:", code, msg);
    throw kieFailure(code, kind);
  }
  return data.downloadUrl;
}

async function waitForResult(taskId, kind, deadlineMs) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < deadlineMs) {
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    let task = null;
    try {
      const polled = await kieJson(
        `${KIE_API_BASE}/api/v1/jobs/recordInfo?taskId=${encodeURIComponent(taskId)}`,
        { method: "GET" },
        15_000
      );
      if (polled.code === 200) task = polled.data;
    } catch {
      continue; // A dropped poll is retried until the deadline.
    }
    if (task?.state === "fail") {
      console.warn("KIE task failed:", task.failCode, task.failMsg);
      throw kieFailure(Number(task.failCode), kind);
    }
    if (task?.state !== "success") continue;
    const url = task.response?.resultUrls?.[0];
    if (!url) throw kieFailure(0, kind);
    return url;
  }
  console.warn("KIE task still running at the deadline:", taskId);
  throw new MediaError(`The ${kind} is taking too long. Please try again in a few minutes.`, 504);
}

async function runModel(model, kind, { prompt, imageUrl, aspectRatio, deadlineMs }) {
  const { code, msg, data } = await kieJson(
    `${KIE_API_BASE}/api/v1/jobs/createTask`,
    {
      method: "POST",
      body: JSON.stringify(
        model.request(prompt.slice(0, model.promptMax), imageUrl, aspectRatio)
      ),
    },
    30_000
  );
  if (code !== 200 || !data?.taskId) {
    console.warn("KIE task rejected:", model.id, code, msg);
    throw kieFailure(code, kind);
  }

  const url = await waitForResult(data.taskId, kind, deadlineMs);

  // KIE deletes its files after 14 days, so the caller stores the bytes.
  let buffer = null;
  let mimeType = kind === "video" ? "video/mp4" : "image/jpeg";
  try {
    const fileRes = await fetch(url, { signal: AbortSignal.timeout(40_000) });
    if (fileRes.ok) {
      buffer = Buffer.from(await fileRes.arrayBuffer());
      const type = fileRes.headers.get("content-type")?.split(";")[0].trim();
      if (type?.startsWith(`${kind}/`)) mimeType = type;
    }
  } catch {
    // The caller falls back to KIE's own link.
  }
  return { url, buffer, mimeType, modelLabel: model.name };
}

async function prepareInput(kind, imageBase64, imageMime) {
  if (!isKieConfigured()) {
    throw new MediaError(`AI ${kind}s are not available yet.`, 503);
  }
  if (!imageBase64) return null;
  if (Buffer.byteLength(imageBase64, "base64") > IMAGE_MAX_BYTES) {
    throw new MediaError("That photo is too large. Use one under 10 MB.", 413);
  }
  return uploadInputImage(imageBase64, imageMime, kind);
}

export async function generateKieVideo({ modelId, prompt, imageBase64, imageMime }) {
  const model = VIDEO_MODELS.find((entry) => entry.id === modelId) ?? VIDEO_MODELS[0];
  const imageUrl = await prepareInput("video", imageBase64, imageMime);
  return runModel(model, "video", { prompt, imageUrl, deadlineMs: VIDEO_DEADLINE_MS });
}

/**
 * Creates one image with the preferred model. If that model fails, or is still
 * working after SLOW_IMAGE_MS, the next one starts too and the first finished
 * image wins. At most one extra model is started for slowness.
 */
export async function generateKieImage({ modelId, prompt, aspectRatio, imageBase64, imageMime }) {
  const imageUrl = await prepareInput("image", imageBase64, imageMime);
  const preferred = IMAGE_MODELS.find((entry) => entry.id === modelId) ?? IMAGE_MODELS[0];
  const queue = [preferred, ...IMAGE_MODELS.filter((entry) => entry !== preferred)];
  const giveUpAt = Date.now() + IMAGE_DEADLINE_MS;

  return new Promise((resolve, reject) => {
    let running = 0;
    let settled = false;

    const startNext = () => {
      const model = queue.shift();
      running += 1;
      runModel(model, "image", {
        prompt,
        imageUrl,
        aspectRatio,
        deadlineMs: giveUpAt - Date.now(),
      }).then(
        (image) => {
          settled = true;
          clearTimeout(slowTimer);
          resolve(image);
        },
        (error) => {
          running -= 1;
          if (settled) return;
          if (queue.length && Date.now() < giveUpAt) startNext();
          else if (running === 0) {
            settled = true;
            clearTimeout(slowTimer);
            reject(error);
          }
        }
      );
    };

    const slowTimer = setTimeout(() => {
      if (!settled && queue.length) startNext();
    }, SLOW_IMAGE_MS);
    startNext();
  });
}
