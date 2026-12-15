import crypto from "node:crypto";

/**
 * Lightweight zero-dependency AWS Signature V4 client for Cloudflare R2 S3 API.
 * Supports bucket auto-creation, object upload, deletion, and HTTP byte-range streaming.
 */
function sha256Hex(data) {
  return crypto.createHash("sha256").update(data).digest("hex");
}

function hmacSha256(key, data) {
  return crypto.createHmac("sha256", key).update(data).digest();
}

function getSigningKey(secretKey, dateStamp, region, service) {
  const kDate = hmacSha256(`AWS4${secretKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  return hmacSha256(kService, "aws4_request");
}

function formatAmzDate(date = new Date()) {
  const iso = date.toISOString().replace(/[:-]|\.\d{3}/g, "");
  return {
    amzDate: iso,
    dateStamp: iso.slice(0, 8),
  };
}

function encodeS3Key(key) {
  return key
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function getR2Config() {
  const endpoint = process.env.R2_ENDPOINT?.trim().replace(/\/+$/, "");
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
  const bucket = process.env.R2_BUCKET?.trim() || "textlio-media";
  const publicBaseUrl = process.env.R2_PUBLIC_URL?.trim().replace(/\/+$/, "") || "";

  if (!endpoint || !accessKeyId || !secretAccessKey) {
    return null;
  }

  return { endpoint, accessKeyId, secretAccessKey, bucket, publicBaseUrl };
}

function signR2Request({
  config,
  method,
  key = "",
  query = "",
  headers = {},
  payloadHash = "UNSIGNED-PAYLOAD",
}) {
  const urlObj = new URL(config.endpoint);
  const host = urlObj.host;
  const canonicalUri = key
    ? `/${encodeURIComponent(config.bucket)}/${encodeS3Key(key)}`
    : `/${encodeURIComponent(config.bucket)}`;

  const { amzDate, dateStamp } = formatAmzDate();
  const region = "auto";
  const service = "s3";

  const signedHeaderMap = {
    host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
  };

  for (const [k, v] of Object.entries(headers)) {
    if (v !== undefined && v !== null && String(v).trim() !== "") {
      signedHeaderMap[k.toLowerCase()] = String(v).trim();
    }
  }

  const sortedHeaderKeys = Object.keys(signedHeaderMap).sort();
  const canonicalHeaders = sortedHeaderKeys
    .map((k) => `${k}:${signedHeaderMap[k]}\n`)
    .join("");
  const signedHeaders = sortedHeaderKeys.join(";");

  const canonicalRequest = [
    method.toUpperCase(),
    canonicalUri,
    query,
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const signingKey = getSigningKey(
    config.secretAccessKey,
    dateStamp,
    region,
    service
  );
  const signature = crypto
    .createHmac("sha256", signingKey)
    .update(stringToSign)
    .digest("hex");

  const authorization = `AWS4-HMAC-SHA256 Credential=${config.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const requestUrl = `${config.endpoint}${canonicalUri}${query ? `?${query}` : ""}`;
  return {
    url: requestUrl,
    headers: {
      ...signedHeaderMap,
      authorization,
    },
  };
}

let bucketEnsureState = "unknown";
let bucketFailedAtMs = 0;

async function ensureR2Bucket(config) {
  if (bucketEnsureState === "ready") return true;
  if (bucketEnsureState === "failed" && Date.now() - bucketFailedAtMs < 60_000) {
    return false;
  }

  try {
    const headSigned = signR2Request({
      config,
      method: "HEAD",
    });
    const headRes = await fetch(headSigned.url, {
      method: "HEAD",
      headers: headSigned.headers,
      signal: AbortSignal.timeout(8000),
    });

    if (headRes.ok) {
      bucketEnsureState = "ready";
      return true;
    }

    if (headRes.status === 404) {
      const createSigned = signR2Request({
        config,
        method: "PUT",
      });
      const createRes = await fetch(createSigned.url, {
        method: "PUT",
        headers: createSigned.headers,
        signal: AbortSignal.timeout(8000),
      });
      if (createRes.ok) {
        bucketEnsureState = "ready";
        return true;
      }
    }
  } catch {
    bucketEnsureState = "failed";
    bucketFailedAtMs = Date.now();
    return false;
  }

  bucketEnsureState = "failed";
  bucketFailedAtMs = Date.now();
  return false;
}

export async function uploadBufferToR2({ key, buffer, contentType }) {
  const config = getR2Config();
  if (!config) {
    return { uploaded: false, reason: "R2 not configured" };
  }

  try {
    const bucketReady = await ensureR2Bucket(config);
    if (!bucketReady) {
      return { uploaded: false, reason: "R2 bucket unavailable or R2 disabled in Cloudflare Dashboard" };
    }

    const payloadHash = sha256Hex(buffer);
    const signed = signR2Request({
      config,
      method: "PUT",
      key,
      headers: {
        "content-type": contentType || "application/octet-stream",
        "content-length": String(buffer.length),
      },
      payloadHash,
    });

    const response = await fetch(signed.url, {
      method: "PUT",
      headers: signed.headers,
      body: buffer,
      signal: AbortSignal.timeout(20000),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      return {
        uploaded: false,
        reason: `R2 upload failed (${response.status}): ${detail.slice(0, 160)}`,
      };
    }

    return {
      uploaded: true,
      key,
      publicUrl: config.publicBaseUrl ? `${config.publicBaseUrl}/${encodeS3Key(key)}` : null,
    };
  } catch (err) {
    return {
      uploaded: false,
      reason: err instanceof Error ? err.message : "R2 upload error",
    };
  }
}

export async function fetchFromR2({ key, rangeHeader }) {
  const config = getR2Config();
  if (!config) return null;

  const extraHeaders = {};
  if (rangeHeader) {
    extraHeaders.range = rangeHeader;
  }

  const signed = signR2Request({
    config,
    method: "GET",
    key,
    headers: extraHeaders,
  });

  return fetch(signed.url, {
    method: "GET",
    headers: signed.headers,
  });
}

export async function deleteFromR2(key) {
  const config = getR2Config();
  if (!config || !key) return;

  try {
    const signed = signR2Request({
      config,
      method: "DELETE",
      key,
    });
    await fetch(signed.url, {
      method: "DELETE",
      headers: signed.headers,
    });
  } catch {
    // Ignore cleanup errors
  }
}
