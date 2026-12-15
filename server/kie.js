import crypto from "node:crypto";

const KIE_API_BASE = "https://api.kie.ai";
const KIE_UPLOAD_BASE = "https://kieai.redpandaai.co";

export const KIE_FEATURED_IMAGE_MODELS = [
  {
    id: "nano-banana-3",
    name: "Nano Banana 3",
    provider: "Google",
    category: "image",
    badge: "Fast · Edit",
    pricingHint: "~4 credits / image",
    supportsImageInput: true,
    imagePairModel: "nano-banana-3",
  },
  {
    id: "gpt-image-2-text-to-image",
    name: "GPT Image 2",
    provider: "OpenAI",
    category: "image",
    badge: "Typography",
    pricingHint: "~6 credits / image",
    supportsImageInput: true,
    imagePairModel: "gpt-image-2-image-to-image",
  },
  {
    id: "flux-3/klein-text-to-image",
    name: "FLUX 3 Klein",
    provider: "Black Forest Labs",
    category: "image",
    badge: "Best Value",
    pricingHint: "~1.6 credits / image",
    supportsImageInput: false,
  },
  {
    id: "flux-2/pro-text-to-image",
    name: "FLUX.2 Pro",
    provider: "Black Forest Labs",
    category: "image",
    badge: "Photoreal",
    pricingHint: "~5 credits / image",
    supportsImageInput: true,
    imagePairModel: "flux-2/pro-image-to-image",
  },
  {
    id: "google/imagen4-fast",
    name: "Imagen 4 Fast",
    provider: "Google",
    category: "image",
    badge: "Sharp",
    pricingHint: "~4 credits / image",
    supportsImageInput: false,
  },
  {
    id: "seedream/5-5-text-to-image",
    name: "Seedream 5.5",
    provider: "ByteDance",
    category: "image",
    badge: "Creative",
    pricingHint: "~3.6 credits / image",
    supportsImageInput: true,
    imagePairModel: "seedream/5-5-image-to-image",
  },
  {
    id: "nano-banana-2",
    name: "Nano Banana 2",
    provider: "Google",
    category: "image",
    badge: "Balanced",
    pricingHint: "~8 credits / image",
    supportsImageInput: true,
    imagePairModel: "nano-banana-2",
  },
  {
    id: "gpt-image-2-6/economy-text-to-image",
    name: "GPT Image 2.6",
    provider: "OpenAI",
    category: "image",
    badge: "Art & GIF",
    pricingHint: "~5 credits / image",
    supportsImageInput: true,
    imagePairModel: "gpt-image-2-6/economy-image-to-image",
  },
  {
    id: "grok-imagine-image-2-0/text-to-image",
    name: "Grok Imagine 2.0",
    provider: "Grok",
    category: "image",
    badge: "Stylized",
    pricingHint: "~4 credits / image",
    supportsImageInput: true,
    imagePairModel: "grok-imagine-image-2-0/image-edit",
  },
  {
    id: "qwen3/text-to-image",
    name: "Qwen Image 3.0",
    provider: "Qwen",
    category: "image",
    badge: "Versatile",
    pricingHint: "~4.8 credits / image",
    supportsImageInput: true,
    imagePairModel: "qwen3/image-to-image",
  },
];

export const KIE_FEATURED_VIDEO_MODELS = [
  {
    id: "google/gemini-omni-flash-1-2",
    name: "Gemini Omni 1.2 Flash",
    provider: "Google",
    category: "video",
    badge: "Text · Img · Vid",
    pricingHint: "~4 credits / sec",
    supportsImageInput: true,
    supportsVideoInput: true,
    imagePairModel: "google/gemini-omni-flash-1-2",
  },
  {
    id: "bytedance/v1-lite-text-to-video",
    name: "Seedance V1 Lite",
    provider: "ByteDance",
    category: "video",
    badge: "Best Value",
    pricingHint: "~2 credits / sec",
    supportsImageInput: true,
    imagePairModel: "bytedance/v1-lite-image-to-video",
  },
  {
    id: "grok-imagine/text-to-video",
    name: "Grok Imagine Video",
    provider: "Grok",
    category: "video",
    badge: "With Audio",
    pricingHint: "~2.4 credits / sec",
    supportsImageInput: true,
    imagePairModel: "grok-imagine/image-to-video",
  },
  {
    id: "pixverse-v6/text-to-video",
    name: "Pixverse V6",
    provider: "Pixverse",
    category: "video",
    badge: "Smooth",
    pricingHint: "~4 credits / sec",
    supportsImageInput: true,
    imagePairModel: "pixverse-v6/image-to-video",
  },
  {
    id: "hailuo/02-text-to-video-standard",
    name: "Hailuo 02 Standard",
    provider: "Hailuo",
    category: "video",
    badge: "Physics",
    pricingHint: "~5 credits / sec",
    supportsImageInput: true,
    imagePairModel: "hailuo/02-image-to-video-standard",
  },
  {
    id: "veo-3-1",
    name: "Veo 3.1 Lite",
    provider: "Google",
    category: "video",
    badge: "Cinema HD",
    pricingHint: "~30 credits / clip",
    supportsImageInput: true,
    imagePairModel: "veo-3-1",
  },
  {
    id: "wan/2-5-text-to-video",
    name: "Wan 2.5",
    provider: "Wan",
    category: "video",
    badge: "720p HD",
    pricingHint: "~12 credits / sec",
    supportsImageInput: true,
    imagePairModel: "wan/2-5-image-to-video",
  },
  {
    id: "kling/v2-5-turbo-text-to-video-pro",
    name: "Kling 2.5 Turbo Pro",
    provider: "Kling",
    category: "video",
    badge: "Pro Motion",
    pricingHint: "~63 credits / 5s",
    supportsImageInput: true,
    imagePairModel: "kling/v2-5-turbo-image-to-video-pro",
  },
];

const FEATURED_BY_ID = new Map(
  [...KIE_FEATURED_IMAGE_MODELS, ...KIE_FEATURED_VIDEO_MODELS].map((m) => [
    m.id,
    m,
  ])
);

const CATALOG_CACHE_TTL_MS = 30 * 60 * 1000;
const SCHEMA_CACHE_TTL_MS = 30 * 60 * 1000;

let catalogCache = null;
const schemaCache = new Map();

export function getKieApiKey() {
  return process.env.KIE_API_KEY?.trim() || "";
}

export function getKieModelDisplayName(modelId) {
  const featured = FEATURED_BY_ID.get(modelId);
  if (featured) return featured.name;
  const cached = catalogCache?.rawModels?.find((m) => m.model === modelId);
  if (cached?.title) {
    return String(cached.title)
      .replace(/\s+API.*$/i, "")
      .replace(/^(Affordable|Generate)\s+/i, "")
      .trim()
      .slice(0, 42);
  }
  return modelId;
}

function classifyCatalogModel(entry) {
  const types = Array.isArray(entry?.taskType) ? entry.taskType : [];
  const lower = types.map((t) => String(t).toLowerCase());
  const hasVideo = lower.some((t) => t.includes("video"));
  const hasImage = lower.some((t) => t.includes("image"));
  if (hasVideo) return "video";
  if (hasImage) return "image";
  return null;
}

export async function getKieModelsCatalog() {
  const apiKey = getKieApiKey();
  const now = Date.now();

  let rawModels = catalogCache?.rawModels ?? null;
  if (apiKey && (!catalogCache || now - catalogCache.fetchedAt > CATALOG_CACHE_TTL_MS)) {
    try {
      const res = await fetch(`${KIE_API_BASE}/api/v1/models`, {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(12_000),
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.code === 200 && Array.isArray(json?.data?.models)) {
          rawModels = json.data.models;
          catalogCache = {
            fetchedAt: now,
            rawModels,
          };
        }
      }
    } catch (err) {
      console.warn("Kie catalog fetch failed:", err?.message || err);
    }
  }

  const rawById = new Map((rawModels || []).map((m) => [m.model, m]));

  const enrichFeatured = (list) =>
    list.map((item) => {
      const live = rawById.get(item.id);
      return {
        ...item,
        pricingDesc: live?.pricingDesc
          ? String(live.pricingDesc).split("\n")[0].trim()
          : item.pricingHint,
        taskTypes: live?.taskType || [
          item.category === "video" ? "Text to Video" : "Text to Image",
        ],
        featured: true,
      };
    });

  const catalogImageModels = [];
  const catalogVideoModels = [];

  for (const m of rawModels || []) {
    if (!m?.model) continue;
    const category = classifyCatalogModel(m);
    if (!category) continue;
    const featuredMeta = FEATURED_BY_ID.get(m.model);
    const entry = {
      id: m.model,
      name: featuredMeta?.name || getKieModelDisplayName(m.model),
      provider: m.provider || featuredMeta?.provider || "Kie.ai",
      category,
      badge: featuredMeta?.badge || (m.taskType?.[0] || category),
      pricingHint:
        featuredMeta?.pricingHint ||
        (m.pricingDesc ? String(m.pricingDesc).split("\n")[0].slice(0, 64) : "Pay-as-you-go"),
      taskTypes: Array.isArray(m.taskType) ? m.taskType : [],
      supportsImageInput:
        featuredMeta?.supportsImageInput ??
        JSON.stringify(m.taskType || []).toLowerCase().includes("image to"),
      supportsVideoInput:
        featuredMeta?.supportsVideoInput ??
        JSON.stringify(m.taskType || []).toLowerCase().includes("video to"),
      featured: Boolean(featuredMeta),
    };
    if (category === "video") {
      catalogVideoModels.push(entry);
    } else {
      catalogImageModels.push(entry);
    }
  }

  return {
    configured: Boolean(apiKey),
    featuredImageModels: enrichFeatured(KIE_FEATURED_IMAGE_MODELS),
    featuredVideoModels: enrichFeatured(KIE_FEATURED_VIDEO_MODELS),
    catalogImageModels:
      catalogImageModels.length > 0
        ? catalogImageModels
        : enrichFeatured(KIE_FEATURED_IMAGE_MODELS),
    catalogVideoModels:
      catalogVideoModels.length > 0
        ? catalogVideoModels
        : enrichFeatured(KIE_FEATURED_VIDEO_MODELS),
  };
}

function resolveRef(doc, ref) {
  if (!ref || typeof ref !== "string" || !ref.startsWith("#/")) return null;
  const parts = ref.slice(2).split("/").map((p) => {
    try {
      return decodeURIComponent(p);
    } catch {
      return p;
    }
  });
  let cur = doc;
  for (const part of parts) {
    cur = cur?.[part];
  }
  return cur || null;
}

async function fetchKieModelSchema(modelId) {
  const cached = schemaCache.get(modelId);
  if (cached && Date.now() - cached.fetchedAt < SCHEMA_CACHE_TTL_MS) {
    return cached.openapi;
  }

  const apiKey = getKieApiKey();
  if (!apiKey) return null;

  try {
    const res = await fetch(`${KIE_API_BASE}/api/v1/models/${modelId}/schema`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) return null;
    const json = await res.json();
    const openapi = json?.code === 200 ? json?.data?.openapi ?? null : null;
    schemaCache.set(modelId, { fetchedAt: Date.now(), openapi });
    return openapi;
  } catch {
    return null;
  }
}

function resolveInputSchemaNode(openapi) {
  const paths = openapi?.paths || {};
  const createTaskOp = paths["/api/v1/jobs/createTask"]?.post;
  if (!createTaskOp) return null;

  let bodySchema = createTaskOp?.requestBody?.content?.["application/json"]?.schema;
  if (bodySchema?.$ref) bodySchema = resolveRef(openapi, bodySchema.$ref);

  let inputSchema = bodySchema?.properties?.input;
  if (inputSchema?.$ref) inputSchema = resolveRef(openapi, inputSchema.$ref);
  if (!inputSchema) return null;

  if (Array.isArray(inputSchema.oneOf) && inputSchema.oneOf.length > 0) {
    const first = inputSchema.oneOf[0];
    inputSchema = first?.$ref ? resolveRef(openapi, first.$ref) : first;
  }

  const properties = {};
  for (const [key, val] of Object.entries(inputSchema?.properties || {})) {
    properties[key] = val?.$ref ? resolveRef(openapi, val.$ref) || val : val;
  }

  return {
    required: Array.isArray(inputSchema?.required) ? inputSchema.required : [],
    properties,
  };
}

function pickEnumMatch(prop, preferredValues) {
  const list = Array.isArray(prop?.enum) ? prop.enum : null;
  if (!list || list.length === 0) {
    return preferredValues[0];
  }
  for (const pref of preferredValues) {
    if (list.includes(pref)) return pref;
  }
  return list[0];
}

function resolveModelVariantForMedia(modelId, hasImage, hasVideo) {
  const cleanId = String(modelId || "").trim();
  const featured = FEATURED_BY_ID.get(cleanId);
  if (hasVideo) {
    if (featured?.supportsVideoInput) return cleanId;
    return "google/gemini-omni-flash-1-2";
  }
  if (hasImage) {
    if (featured?.imagePairModel) return featured.imagePairModel;
    if (cleanId.endsWith("-text-to-image")) {
      return cleanId.replace(/-text-to-image$/, "-image-to-image");
    }
    if (cleanId.endsWith("-text-to-video")) {
      return cleanId.replace(/-text-to-video$/, "-image-to-video");
    }
  }
  return cleanId;
}

export async function uploadToKieTempFile({
  base64Data,
  buffer,
  mimeType = "image/jpeg",
  fileName,
  fileUrl,
}) {
  const apiKey = getKieApiKey();
  if (!apiKey) throw new Error("KIE_API_KEY is missing");

  if (buffer && buffer.length) {
    const ext = mimeType.includes("mp4")
      ? "mp4"
      : mimeType.includes("webm")
        ? "webm"
        : mimeType.includes("png")
          ? "png"
          : "bin";
    const form = new FormData();
    const blob = new Blob([buffer], { type: mimeType });
    form.append("file", blob, fileName || `upload-${Date.now()}.${ext}`);
    form.append("uploadPath", "texalo-ai/inputs");
    form.append("fileName", fileName || `upload-${Date.now()}.${ext}`);

    const res = await fetch(`${KIE_UPLOAD_BASE}/api/file-stream-upload`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: form,
      signal: AbortSignal.timeout(45_000),
    });
    const json = await res.json().catch(() => null);
    if (res.ok && json?.code === 200 && json?.data?.downloadUrl) {
      return json.data.downloadUrl;
    }
    throw new Error(json?.msg || "Failed to stream input file to Kie");
  }

  if (base64Data) {
    const cleanB64 = base64Data.startsWith("data:")
      ? base64Data
      : `data:${mimeType};base64,${base64Data}`;
    const ext = mimeType.includes("png")
      ? "png"
      : mimeType.includes("webp")
        ? "webp"
        : "jpg";
    const res = await fetch(`${KIE_UPLOAD_BASE}/api/file-base64-upload`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        base64Data: cleanB64,
        uploadPath: "texalo-ai/inputs",
        fileName: fileName || `input-${Date.now()}.${ext}`,
      }),
      signal: AbortSignal.timeout(30_000),
    });
    const json = await res.json().catch(() => null);
    if (res.ok && json?.code === 200 && json?.data?.downloadUrl) {
      return json.data.downloadUrl;
    }
    throw new Error(json?.msg || "Failed to upload input file to Kie");
  }

  if (fileUrl) {
    const res = await fetch(`${KIE_UPLOAD_BASE}/api/file-url-upload`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        fileUrl,
        uploadPath: "texalo-ai/inputs",
      }),
      signal: AbortSignal.timeout(30_000),
    });
    const json = await res.json().catch(() => null);
    if (res.ok && json?.code === 200 && json?.data?.downloadUrl) {
      return json.data.downloadUrl;
    }
  }

  return null;
}

function buildKieTaskInput({
  modelId,
  schemaNode,
  prompt,
  kind,
  uploadedImageUrl,
  uploadedVideoUrl,
}) {
  const input = {};
  const props = schemaNode?.properties || {};
  const required = new Set(schemaNode?.required || []);
  const hasProp = (k) => Object.prototype.hasOwnProperty.call(props, k);

  if (hasProp("prompt") || required.has("prompt") || Object.keys(props).length === 0) {
    input.prompt = prompt;
  }

  // Model-level tier field (e.g. veo-3-1 expects input.model = 'veo3_lite')
  if (hasProp("model") && props.model?.enum) {
    input.model = pickEnumMatch(props.model, ["veo3_lite", "veo3_fast", "veo3"]);
  }

  // Aspect ratio
  if (hasProp("aspect_ratio")) {
    input.aspect_ratio = pickEnumMatch(
      props.aspect_ratio,
      kind === "video"
        ? ["16:9", "9:16", "1:1", "auto", "Auto"]
        : ["1:1", "4:3", "16:9", "auto"]
    );
  }

  // Resolution / quality / size (cost-aware sharp defaults)
  if (hasProp("resolution")) {
    input.resolution = pickEnumMatch(
      props.resolution,
      kind === "video"
        ? ["720p", "480p", "360p", "1080p", "720P", "480P"]
        : ["1K", "2K", "1k"]
    );
  }
  if (hasProp("quality") && (required.has("quality") || !hasProp("resolution"))) {
    input.quality = pickEnumMatch(props.quality, [
      "720p",
      "540p",
      "480p",
      "360p",
      "medium",
      "standard",
      "high",
    ]);
  }
  if (hasProp("size") && (required.has("size") || !hasProp("resolution"))) {
    input.size = pickEnumMatch(props.size, ["1K", "1.5K", "2K", "1024x1024"]);
  }

  // Duration for video models
  if (hasProp("duration")) {
    const durProp = props.duration;
    if (Array.isArray(durProp?.enum) && durProp.enum.length > 0) {
      input.duration = pickEnumMatch(durProp, ["5", 5, "6", 6, "4", 4, 8, "8"]);
    } else if (durProp?.type === "integer" || durProp?.type === "number") {
      input.duration = 5;
    } else {
      input.duration = "5";
    }
  }

  // Output format fallback
  if (hasProp("output_format") && required.has("output_format")) {
    input.output_format = pickEnumMatch(props.output_format, ["png", "jpeg", "jpg"]);
  }

  // Attach uploaded image to whichever schema key this model defines
  if (uploadedImageUrl) {
    if (hasProp("image_input")) {
      input.image_input = [uploadedImageUrl];
    } else if (hasProp("image_urls")) {
      input.image_urls = [uploadedImageUrl];
    } else if (hasProp("input_urls")) {
      input.input_urls = [uploadedImageUrl];
    } else if (hasProp("image_url")) {
      input.image_url = uploadedImageUrl;
    } else if (hasProp("input_image")) {
      input.input_image = uploadedImageUrl;
    } else if (hasProp("image")) {
      input.image = uploadedImageUrl;
    } else if (hasProp("first_frame_url")) {
      input.first_frame_url = uploadedImageUrl;
    } else if (hasProp("first_frame_image")) {
      input.first_frame_image = uploadedImageUrl;
    }
  }

  // Attach uploaded video to whichever schema key this model defines
  if (uploadedVideoUrl) {
    if (hasProp("video_list")) {
      input.video_list = [uploadedVideoUrl];
    } else if (hasProp("video_urls")) {
      input.video_urls = [uploadedVideoUrl];
    } else if (hasProp("video_url")) {
      input.video_url = uploadedVideoUrl;
    } else if (hasProp("video")) {
      input.video = uploadedVideoUrl;
    }
  }

  if (modelId === "nano-banana-3" && !input.resolution) {
    input.resolution = "1K";
  }

  return input;
}

function extractResultUrls(taskData) {
  const fromResp = taskData?.response;
  if (Array.isArray(fromResp?.resultUrls) && fromResp.resultUrls.length > 0) {
    return fromResp.resultUrls;
  }
  if (Array.isArray(fromResp?.result_urls) && fromResp.result_urls.length > 0) {
    return fromResp.result_urls;
  }

  const rj = taskData?.resultJson;
  if (!rj) return [];
  try {
    const obj = typeof rj === "string" ? JSON.parse(rj) : rj;
    if (Array.isArray(obj?.resultUrls)) return obj.resultUrls;
    if (Array.isArray(obj?.result_urls)) return obj.result_urls;
    if (Array.isArray(obj?.data?.resultUrls)) return obj.data.resultUrls;
    if (typeof obj?.resultUrl === "string") return [obj.resultUrl];
    if (typeof obj?.video_url === "string") return [obj.video_url];
  } catch {
    // ignore malformed json string
  }
  return [];
}

function mapKieErrorMessage(code, rawMsg) {
  const cleanMsg = String(rawMsg || "").trim();
  if (code === 402 || /insufficient|credit|balance/i.test(cleanMsg)) {
    return "Your Kie.ai credit balance is too low for this model. Try a lighter model like FLUX 3 Klein (~1.6 credits) or Seedance V1 Lite (~2 credits/s), or top up credits on kie.ai.";
  }
  if (code === 401) {
    return "Kie.ai rejected the API key. Check KIE_API_KEY in server configuration.";
  }
  if (code === 429) {
    return "Kie.ai rate limit reached. Please wait a moment and try again.";
  }
  if (code === 422) {
    return cleanMsg || "The selected model rejected the input parameters. Try another model or simplify your prompt.";
  }
  return cleanMsg || `Kie.ai request failed (${code})`;
}

async function downloadKieResultFile(url, kind) {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(45_000),
    });
    if (!res.ok) return null;
    const arrayBuffer = await res.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    if (!buffer.length) return null;

    const headerMime = (res.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    const fallbackMime = kind === "video" ? "video/mp4" : "image/png";
    const mimeType =
      headerMime && headerMime !== "application/octet-stream"
        ? headerMime
        : fallbackMime;

    let ext = kind === "video" ? "mp4" : "png";
    if (mimeType.includes("jpeg") || mimeType.includes("jpg")) ext = "jpg";
    else if (mimeType.includes("webp")) ext = "webp";
    else if (mimeType.includes("gif")) ext = "gif";
    else if (mimeType.includes("webm")) ext = "webm";

    return { buffer, mimeType, ext };
  } catch {
    return null;
  }
}

export async function runKieMediaGeneration({
  requestedModelId,
  kind,
  prompt,
  inputImageBase64,
  inputImageMime,
  inputImageUrl,
  inputVideoBuffer,
  inputVideoMime,
  inputVideoUrl,
}) {
  const apiKey = getKieApiKey();
  if (!apiKey) {
    throw new Error("KIE_API_KEY is not configured");
  }

  const defaultModel =
    kind === "video" ? "google/gemini-omni-flash-1-2" : "nano-banana-3";
  const baseModelId = (requestedModelId || defaultModel).trim();
  const targetModelId = resolveModelVariantForMedia(
    baseModelId,
    Boolean(inputImageBase64 || inputImageUrl),
    Boolean(inputVideoBuffer || inputVideoUrl)
  );

  // Upload attached image / video to Kie's temp host if needed
  let kieImageUrl = null;
  if (inputImageBase64 || inputImageUrl) {
    if (inputImageBase64) {
      kieImageUrl = await uploadToKieTempFile({
        base64Data: inputImageBase64,
        mimeType: inputImageMime || "image/jpeg",
      });
    } else if (inputImageUrl) {
      kieImageUrl =
        (await uploadToKieTempFile({ fileUrl: inputImageUrl }).catch(() => null)) ||
        inputImageUrl;
    }
  }

  let kieVideoUrl = null;
  if (inputVideoBuffer?.length) {
    kieVideoUrl = await uploadToKieTempFile({
      buffer: inputVideoBuffer,
      mimeType: inputVideoMime || "video/mp4",
    });
  } else if (inputVideoUrl) {
    kieVideoUrl =
      (await uploadToKieTempFile({ fileUrl: inputVideoUrl }).catch(() => null)) ||
      inputVideoUrl;
  }

  // Try resolved model first; if user didn't pick a custom model and variant is missing schema, fall back cleanly
  const openapi = await fetchKieModelSchema(targetModelId);
  const schemaNode = openapi ? resolveInputSchemaNode(openapi) : null;
  const inputPayload = buildKieTaskInput({
    modelId: targetModelId,
    schemaNode,
    prompt,
    kind,
    uploadedImageUrl: kieImageUrl,
    uploadedVideoUrl: kieVideoUrl,
  });

  const createRes = await fetch(`${KIE_API_BASE}/api/v1/jobs/createTask`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: targetModelId,
      input: inputPayload,
    }),
    signal: AbortSignal.timeout(25_000),
  });

  const createJson = await createRes.json().catch(() => null);
  if (!createRes.ok || createJson?.code !== 200 || !createJson?.data?.taskId) {
    const errCode = createJson?.code ?? createRes.status;
    throw new Error(mapKieErrorMessage(errCode, createJson?.msg));
  }

  const taskId = createJson.data.taskId;
  const deadlineMs = kind === "video" ? 175_000 : 105_000;
  const startedAt = Date.now();

  while (Date.now() - startedAt < deadlineMs) {
    const elapsed = Date.now() - startedAt;
    const waitMs = elapsed < 15_000 ? 2200 : 3200;
    await new Promise((resolve) => setTimeout(resolve, waitMs));

    const pollRes = await fetch(
      `${KIE_API_BASE}/api/v1/jobs/recordInfo?taskId=${encodeURIComponent(taskId)}`,
      {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(15_000),
      }
    );
    if (!pollRes.ok) continue;

    const pollJson = await pollRes.json().catch(() => null);
    if (!pollJson || pollJson.code !== 200) {
      if (pollJson?.code && pollJson.code !== 200) {
        throw new Error(mapKieErrorMessage(pollJson.code, pollJson.msg));
      }
      continue;
    }

    const taskData = pollJson.data;
    const state = String(taskData?.state || "").toLowerCase();

    if (state === "fail" || Number(taskData?.successFlag) === 3) {
      throw new Error(
        mapKieErrorMessage(
          Number(taskData?.failCode) || 500,
          taskData?.failMsg || "Generation failed on Kie.ai"
        )
      );
    }

    if (state === "success" || Number(taskData?.successFlag) === 1) {
      const urls = extractResultUrls(taskData);
      if (!urls.length) {
        throw new Error("Kie.ai finished the task but returned no media URLs.");
      }
      const primaryUrl = urls[0];
      const downloaded = await downloadKieResultFile(primaryUrl, kind);
      const idToken = crypto.randomBytes(3).toString("hex");
      return {
        modelId: targetModelId,
        modelLabel: getKieModelDisplayName(targetModelId),
        remoteUrl: primaryUrl,
        downloaded,
        fileSuffix: idToken,
      };
    }
  }

  throw new Error(
    kind === "video"
      ? "Video generation is taking longer than expected. Try a faster model like Seedance V1 Lite or Gemini Omni 1.2 Flash."
      : "Image generation timed out. Please try again."
  );
}
