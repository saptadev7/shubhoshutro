import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { and, count, eq, ne } from "drizzle-orm";
import { getDb } from "@/db";
import { mediaObjects, profilePhotos } from "@/db/schema";
import { getCompletedViewer } from "@/lib/data/access";
import { MAX_PHOTOS_PER_PROFILE, PHOTO_MAX_BYTES } from "@/lib/domain/constants";
import { buildObjectKey, deleteObject, isR2Configured, putObject } from "@/lib/media-storage";
import { analyzePhoto } from "@/lib/photo-analysis";

export const runtime = "nodejs";

function sniffImage(bytes: Uint8Array): "image/jpeg" | "image/png" | "image/webp" | null {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

export async function POST(request: Request) {
  const viewer = await getCompletedViewer();
  if (!viewer) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (viewer.profile.status === "suspended") {
    return NextResponse.json({ error: "suspended" }, { status: 403 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }
  const file = form.get("photo");
  if (!(file instanceof File)) return NextResponse.json({ error: "missing_file" }, { status: 400 });
  if (file.size === 0) return NextResponse.json({ error: "empty_file" }, { status: 400 });
  if (file.size > PHOTO_MAX_BYTES) return NextResponse.json({ error: "too_large" }, { status: 413 });

  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = sniffImage(bytes);
  if (!mime) return NextResponse.json({ error: "unsupported_type" }, { status: 415 });

  const db = await getDb();
  const existing = await db
    .select({ value: count() })
    .from(profilePhotos)
    .where(and(eq(profilePhotos.profileId, viewer.profile.id), ne(profilePhotos.status, "removed")));
  const currentCount = existing[0]?.value ?? 0;
  if (currentCount >= MAX_PHOTOS_PER_PROFILE) {
    return NextResponse.json({ error: "photo_limit" }, { status: 409 });
  }

  const analysis = await analyzePhoto(bytes, mime);

  const objectKey = isR2Configured() ? buildObjectKey(viewer.user.id, mime) : null;
  if (objectKey && !(await putObject(objectKey, bytes, mime))) {
    return NextResponse.json({ error: "storage_failed" }, { status: 502 });
  }

  try {
    const photo = await db.transaction(async (tx) => {
      const [media] = await tx
        .insert(mediaObjects)
        .values({
          ownerUserId: viewer.user.id,
          mimeType: mime,
          sizeBytes: bytes.byteLength,
          data: objectKey ? null : bytes,
          objectKey,
        })
        .returning({ id: mediaObjects.id });

      const [created] = await tx
        .insert(profilePhotos)
        .values({
          profileId: viewer.profile.id,
          mediaId: media.id,
          status: "pending",
          isPrimary: false,
          sortOrder: currentCount,
          analysisStatus: analysis.status,
          analysisProvider: analysis.provider,
          analysisFlags: analysis.flags,
          faceCount: analysis.faceCount,
          nsfwScore: analysis.nsfwScore,
          analysisSummary: analysis.summary,
          analysisMeta: analysis.meta,
          analyzedAt: new Date(),
        })
        .returning({ id: profilePhotos.id, status: profilePhotos.status });
      return created;
    });

    revalidatePath("/profile");
    revalidatePath("/admin/photos");
    revalidatePath("/admin");
    return NextResponse.json({ photo }, { status: 201 });
  } catch (error) {
    if (objectKey) await deleteObject(objectKey);
    throw error;
  }
}
