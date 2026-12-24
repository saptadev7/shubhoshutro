import "server-only";

export type PhotoAnalysis = {
  status: "passed" | "flagged" | "failed" | "skipped";
  provider: string;
  flags: string[];
  faceCount: number | null;
  nsfwScore: number | null;
  summary: string;
  meta: Record<string, unknown>;
};

type VisionSafeSearch = {
  adult?: string;
  violence?: string;
  racy?: string;
  medical?: string;
  spoof?: string;
};
type VisionFace = { detectionConfidence?: number };
type VisionLabel = { description?: string; score?: number };

const LIKELY = new Set(["LIKELY", "VERY_LIKELY"]);
const POSSIBLE = new Set(["POSSIBLE", "LIKELY", "VERY_LIKELY"]);

async function trySharpMeta(bytes: Uint8Array): Promise<Record<string, unknown>> {
  try {
    // sharp is available in this project; use dynamic import to avoid hard crash in edge-less envs.
    const mod = await import("sharp");
    const sharp = (mod.default ?? mod) as unknown as (input: Buffer) => {
      metadata: () => Promise<{ width?: number; height?: number; format?: string; space?: string; hasAlpha?: boolean }>;
    };
    const meta = await sharp(Buffer.from(bytes)).metadata();
    return {
      width: meta.width ?? null,
      height: meta.height ?? null,
      format: meta.format ?? null,
      space: meta.space ?? null,
      hasAlpha: meta.hasAlpha ?? null,
    };
  } catch {
    return {};
  }
}

async function analyzeWithGoogleVision(bytes: Uint8Array): Promise<PhotoAnalysis | null> {
  const apiKey = process.env.GOOGLE_CLOUD_VISION_API_KEY;
  if (!apiKey) return null;

  const content = Buffer.from(bytes).toString("base64");
  const response = await fetch(`https://vision.googleapis.com/v1/images:annotate?key=${encodeURIComponent(apiKey)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      requests: [
        {
          image: { content },
          features: [
            { type: "FACE_DETECTION", maxResults: 10 },
            { type: "SAFE_SEARCH_DETECTION", maxResults: 1 },
            { type: "LABEL_DETECTION", maxResults: 10 },
          ],
        },
      ],
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    return {
      status: "failed",
      provider: "google_vision",
      flags: ["analysis_failed"],
      faceCount: null,
      nsfwScore: null,
      summary: `Vision API request failed (${response.status}). Manual review required.`,
      meta: { httpStatus: response.status },
    };
  }

  const json = (await response.json()) as {
    responses?: Array<{
      faceAnnotations?: VisionFace[];
      safeSearchAnnotation?: VisionSafeSearch;
      labelAnnotations?: VisionLabel[];
      error?: { message?: string };
    }>;
  };
  const result = json.responses?.[0];
  if (!result) {
    return {
      status: "failed",
      provider: "google_vision",
      flags: ["analysis_failed"],
      faceCount: null,
      nsfwScore: null,
      summary: "Vision API returned no result. Manual review required.",
      meta: {},
    };
  }
  if (result.error?.message) {
    return {
      status: "failed",
      provider: "google_vision",
      flags: ["analysis_failed"],
      faceCount: null,
      nsfwScore: null,
      summary: `Vision API error: ${result.error.message}`,
      meta: { error: result.error.message },
    };
  }

  const faces = result.faceAnnotations ?? [];
  const safe = result.safeSearchAnnotation ?? {};
  const labels = (result.labelAnnotations ?? []).slice(0, 8).map((l) => ({
    description: l.description,
    score: l.score,
  }));

  const flags: string[] = [];
  if (LIKELY.has(safe.adult ?? "")) flags.push("nsfw_adult");
  else if (POSSIBLE.has(safe.adult ?? "")) flags.push("possible_nsfw_adult");
  if (LIKELY.has(safe.racy ?? "")) flags.push("nsfw_racy");
  else if (POSSIBLE.has(safe.racy ?? "")) flags.push("possible_nsfw_racy");
  if (LIKELY.has(safe.violence ?? "")) flags.push("violence");
  if (LIKELY.has(safe.spoof ?? "")) flags.push("possible_spoof");
  if (faces.length === 0) flags.push("no_face_detected");
  if (faces.length > 1) flags.push("multiple_faces_detected");

  const nsfwScore =
    safe.adult === "VERY_LIKELY" ? 1 :
    safe.adult === "LIKELY" ? 0.8 :
    safe.adult === "POSSIBLE" ? 0.45 :
    safe.adult === "UNLIKELY" ? 0.15 : 0.05;

  const hardBlock = flags.includes("nsfw_adult") || flags.includes("nsfw_racy") || flags.includes("violence");
  const status: PhotoAnalysis["status"] = hardBlock ? "flagged" : "passed";
  const summary = hardBlock
    ? "AI flagged this photo for manual review (possible NSFW/violence)."
    : faces.length === 1
      ? "AI check passed: single face detected, no NSFW flags."
      : faces.length === 0
        ? "AI check: no face detected; manual review recommended."
        : "AI check: multiple faces detected; manual review recommended.";

  if (!hardBlock && faces.length !== 1) {
    // Not blocked, but should still be reviewed by a human.
    // Keep status "passed" only when clearly safe+single-face; otherwise mark flagged for review.
    return {
      status: "flagged",
      provider: "google_vision",
      flags,
      faceCount: faces.length,
      nsfwScore,
      summary,
      meta: { safeSearch: safe, labels, faceDetectionConfidence: faces[0]?.detectionConfidence ?? null },
    };
  }

  return {
    status,
    provider: "google_vision",
    flags,
    faceCount: faces.length,
    nsfwScore,
    summary,
    meta: { safeSearch: safe, labels, faceDetectionConfidence: faces[0]?.detectionConfidence ?? null },
  };
}

export async function analyzePhoto(bytes: Uint8Array, mimeType: string): Promise<PhotoAnalysis> {
  const baseMeta = { ...(await trySharpMeta(bytes)), mimeType, bytes: bytes.byteLength };

  try {
    const vision = await analyzeWithGoogleVision(bytes);
    if (vision) {
      return { ...vision, meta: { ...baseMeta, ...vision.meta } };
    }
  } catch (error) {
    return {
      status: "failed",
      provider: "google_vision",
      flags: ["analysis_failed"],
      faceCount: null,
      nsfwScore: null,
      summary: "AI analysis failed; manual review required.",
      meta: { ...baseMeta, error: error instanceof Error ? error.message : String(error) },
    };
  }

  // No AI provider configured — record metadata and require manual review.
  return {
    status: "skipped",
    provider: "none",
    flags: ["manual_review_required"],
    faceCount: null,
    nsfwScore: null,
    summary: "AI photo verification is not configured. Photo queued for manual review.",
    meta: baseMeta,
  };
}
