/**
 * Free backup images for Texalo AI, used when KIE cannot make one.
 *
 * Cloudflare Workers AI (FLUX.1 schnell), covered by the free daily allowance
 * of the Cloudflare account that already hosts R2.
 */
const MODEL_NAME = "FLUX.1 Schnell";

export async function generateFreeImage(prompt) {
  const token = process.env.CLOUDFLARE_API_TOKEN?.trim();
  const accountId = process.env.R2_ACCOUNT_ID?.trim();
  if (!token || !accountId) return null;

  try {
    const res = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/@cf/black-forest-labs/flux-1-schnell`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ prompt: prompt.slice(0, 2048) }),
        signal: AbortSignal.timeout(45_000),
      }
    );
    if (!res.ok) {
      console.warn("Cloudflare image generation failed:", res.status);
      return null;
    }
    const data = await res.json();
    const b64 = data?.result?.image;
    if (typeof b64 !== "string" || b64.length < 100) return null;
    return {
      buffer: Buffer.from(b64, "base64"),
      mimeType: "image/jpeg",
      ext: "jpg",
      modelLabel: MODEL_NAME,
    };
  } catch (err) {
    console.warn("Cloudflare image generation failed:", err?.message || err);
    return null;
  }
}

/** An error whose message is written for the person using the app. */
export class MediaError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.status = status;
  }
}
