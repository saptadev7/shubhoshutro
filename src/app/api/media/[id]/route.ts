import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { mediaObjects, profilePhotos, profiles } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { isActiveConnection } from "@/lib/data/access";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const db = await getDb();
  const rows = await db
    .select({ photo: profilePhotos, profile: profiles, media: mediaObjects })
    .from(profilePhotos)
    .innerJoin(profiles, eq(profiles.id, profilePhotos.profileId))
    .innerJoin(mediaObjects, eq(mediaObjects.id, profilePhotos.mediaId))
    .where(eq(profilePhotos.id, id))
    .limit(1);
  const row = rows[0];
  if (!row) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const isStaff = user.role === "admin" || user.role === "moderator";
  const isOwner = row.profile.userId === user.id;
  let allowed = false;

  if (isStaff || isOwner) {
    allowed = true;
  } else if (
    row.photo.status === "approved" &&
    row.profile.status === "approved" &&
    row.profile.visibility !== "hidden"
  ) {
    if (row.profile.photoVisibility === "all") {
      allowed = true;
    } else if (row.profile.photoVisibility === "connections") {
      const own = await db
        .select({ id: profiles.id })
        .from(profiles)
        .where(eq(profiles.userId, user.id))
        .limit(1);
      if (own[0]) {
        allowed = await isActiveConnection(own[0].id, row.profile.id);
      }
    }
  }

  if (!allowed) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const bytes = Buffer.from(row.media.data);
  return new NextResponse(bytes, {
    status: 200,
    headers: {
      "Content-Type": row.media.mimeType,
      "Content-Length": String(bytes.byteLength),
      "Cache-Control": "private, max-age=300, no-store",
      "Content-Disposition": "inline",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
