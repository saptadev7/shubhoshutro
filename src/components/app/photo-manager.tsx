"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Loader2, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { makePrimaryPhotoAction, removePhotoAction } from "@/app/actions/profile";
import { ActionForm, ActionSubmit } from "@/components/ui/action-form";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/client";
import { MAX_PHOTOS_PER_PROFILE, PHOTO_MAX_BYTES } from "@/lib/domain/constants";
import { cn } from "@/lib/utils";

export type PhotoItem = {
  id: string;
  status: "pending" | "approved" | "rejected" | "removed";
  isPrimary: boolean;
  moderationNote: string | null;
};

export function PhotoManager({ photos }: { photos: PhotoItem[] }) {
  const { t, locale } = useI18n();
  const isBn = locale === "bn";
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [, startTransition] = useTransition();

  const activeCount = photos.filter((photo) => photo.status !== "removed").length;
  const canUpload = activeCount < MAX_PHOTOS_PER_PROFILE;

  const upload = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0) return;
    const remaining = MAX_PHOTOS_PER_PROFILE - activeCount;
    if (remaining <= 0) {
      toast.error(t.me.photoLimit);
      return;
    }
    setUploading(true);
    let uploaded = 0;
    for (const file of list.slice(0, remaining)) {
      if (file.size > PHOTO_MAX_BYTES) {
        toast.error(isBn ? `${file.name}: ছবিটি ৫ MB-এর বেশি।` : `${file.name}: larger than 5 MB.`);
        continue;
      }
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        toast.error(isBn ? `${file.name}: শুধু JPG, PNG বা WebP।` : `${file.name}: use JPG, PNG or WebP.`);
        continue;
      }
      try {
        const body = new FormData();
        body.set("photo", file);
        const response = await fetch("/api/photos", { method: "POST", body });
        if (!response.ok) {
          const payload = (await response.json().catch(() => ({}))) as { error?: string };
          if (payload.error === "photo_limit") toast.error(t.me.photoLimit);
          else if (payload.error === "too_large") toast.error(isBn ? "ছবিটি ৫ MB-এর বেশি।" : "The photo is larger than 5 MB.");
          else toast.error(t.me.uploadError);
          continue;
        }
        uploaded += 1;
      } catch {
        toast.error(t.me.uploadError);
      }
    }
    setUploading(false);
    if (inputRef.current) inputRef.current.value = "";
    if (uploaded > 0) {
      toast.success(t.me.uploadSuccess);
      startTransition(() => router.refresh());
    }
  };

  const statusLabel = (status: PhotoItem["status"]) =>
    status === "approved"
      ? t.me.photoApproved
      : status === "pending"
        ? t.me.photoPending
        : t.me.photoRejected;

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-editorial text-xl font-bold text-ink">{t.me.photosTitle}</h2>
          <p className="mt-1 max-w-md text-sm leading-relaxed text-muted">{t.me.photosSubtitle}</p>
        </div>
        <span className="rounded-full border border-line bg-paper px-3 py-1.5 text-xs font-semibold text-ink">
          {activeCount} / {MAX_PHOTOS_PER_PROFILE}
        </span>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="sr-only"
        onChange={(event) => {
          if (event.target.files) void upload(event.target.files);
        }}
      />

      {photos.length === 0 ? (
        <div
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            if (event.dataTransfer.files) void upload(event.dataTransfer.files);
          }}
          className={cn(
            "mt-5 flex flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-10 text-center transition-colors",
            dragging ? "border-ink bg-mustard-soft/50" : "border-line-strong bg-paper/50",
          )}
        >
          <span className="flex size-12 items-center justify-center rounded-full border border-line bg-shankha">
            <ImagePlus className="size-5 text-ink" aria-hidden />
          </span>
          <p className="mt-3 text-sm font-bold text-ink">{t.me.noPhotos}</p>
          <p className="mt-1 max-w-xs text-xs leading-relaxed text-muted">{t.me.noPhotosHint}</p>
          <Button type="button" className="mt-4" size="sm" onClick={() => inputRef.current?.click()} disabled={uploading}>
            {uploading ? <Loader2 className="animate-spin" aria-hidden /> : <ImagePlus aria-hidden />}
            {uploading ? t.me.uploading : t.me.uploadPhoto}
          </Button>
          <p className="mt-3 text-[11px] text-muted">{t.me.photoHint}</p>
        </div>
      ) : (
        <>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {photos.map((photo) => (
              <div
                key={photo.id}
                className="group relative overflow-hidden rounded-2xl border border-line bg-paper"
              >
                <div className="aspect-[4/4.6] overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/media/${photo.id}`}
                    alt=""
                    className="size-full object-cover"
                    loading="lazy"
                  />
                </div>
                <div className="absolute left-2 top-2 flex flex-wrap gap-1">
                  {photo.isPrimary && photo.status === "approved" ? (
                    <Badge tone="ink" className="text-[10px]">
                      <Star className="size-2.5" aria-hidden />
                      {t.me.primary}
                    </Badge>
                  ) : null}
                  <Badge
                    tone={photo.status === "approved" ? "moss" : photo.status === "pending" ? "mustard" : "sindoor"}
                    className="text-[10px]"
                  >
                    {statusLabel(photo.status)}
                  </Badge>
                </div>
                <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1.5 bg-gradient-to-t from-ink/85 to-transparent p-2 pt-8 opacity-100 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                  {photo.status === "approved" && !photo.isPrimary ? (
                    <ActionForm action={makePrimaryPhotoAction}>
                      <input type="hidden" name="photoId" value={photo.id} />
                      <ActionSubmit variant="inverse" size="xs">
                        <Star aria-hidden />
                        {t.me.makePrimary}
                      </ActionSubmit>
                    </ActionForm>
                  ) : null}
                  <ActionForm action={removePhotoAction}>
                    <input type="hidden" name="photoId" value={photo.id} />
                    <ActionSubmit variant="danger" size="xs">
                      <Trash2 aria-hidden />
                      {t.me.photoRemove}
                    </ActionSubmit>
                  </ActionForm>
                </div>
                {photo.status === "rejected" && photo.moderationNote ? (
                  <p className="border-t border-sindoor/20 bg-sindoor-soft px-2.5 py-2 text-[10px] leading-snug text-sindoor">
                    {photo.moderationNote}
                  </p>
                ) : null}
              </div>
            ))}

            {canUpload ? (
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                disabled={uploading}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragging(false);
                  if (event.dataTransfer.files) void upload(event.dataTransfer.files);
                }}
                className={cn(
                  "flex aspect-[4/4.6] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed text-center transition-colors disabled:opacity-60",
                  dragging
                    ? "border-ink bg-mustard-soft"
                    : "border-line-strong bg-paper/50 hover:border-ink hover:bg-paper",
                )}
              >
                {uploading ? (
                  <Loader2 className="size-5 animate-spin text-ink" aria-hidden />
                ) : (
                  <ImagePlus className="size-5 text-ink" aria-hidden />
                )}
                <span className="px-3 text-xs font-semibold text-ink">
                  {uploading ? t.me.uploading : t.me.uploadPhoto}
                </span>
                <span className="px-3 text-[10px] leading-snug text-muted">{t.me.photoHint}</span>
              </button>
            ) : null}
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-muted">{t.me.photoHint}</p>
          {!canUpload ? <p className="mt-1 text-xs font-medium text-sindoor">{t.me.photoLimit}</p> : null}
        </>
      )}
    </Card>
  );
}
