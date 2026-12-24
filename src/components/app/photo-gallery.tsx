"use client";

import { useState } from "react";
import { CameraOff } from "lucide-react";
import { Avatar } from "@/components/app/profile-bits";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

export function PhotoGallery({
  name,
  photoIds,
  noPhotoNote,
}: {
  name: string;
  photoIds: string[];
  noPhotoNote?: string;
}) {
  const { locale } = useI18n();
  const [active, setActive] = useState(0);
  const current = photoIds[Math.min(active, photoIds.length - 1)];

  return (
    <div>
      <div className="relative aspect-[4/4.5] overflow-hidden rounded-3xl border border-line bg-paper">
        {current ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/media/${current}`} alt={name} className="size-full object-cover" />
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-4 p-8 text-center">
            <Avatar name={name} className="size-32 text-4xl sm:size-40 sm:text-5xl" />
            <p className="flex items-center gap-1.5 text-xs leading-relaxed text-muted">
              <CameraOff className="size-3.5 shrink-0" aria-hidden />
              {noPhotoNote ?? (locale === "bn" ? "এখনও কোনো ছবি নেই" : "No photos yet")}
            </p>
          </div>
        )}
      </div>
      {photoIds.length > 1 ? (
        <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6">
          {photoIds.map((id, index) => (
            <button
              key={id}
              type="button"
              onClick={() => setActive(index)}
              aria-label={`${name} — ${index + 1}`}
              aria-pressed={index === active}
              className={cn(
                "aspect-square overflow-hidden rounded-xl border-2 transition-colors",
                index === active ? "border-ink" : "border-transparent opacity-75 hover:opacity-100",
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/media/${id}`} alt="" className="size-full object-cover" loading="lazy" />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function LockedPhotoPanel({ name, title, body }: { name: string; title: string; body: string }) {
  return (
    <div className="flex aspect-[4/4.5] flex-col items-center justify-center gap-4 rounded-3xl border border-dashed border-line-strong bg-paper p-8 text-center">
      <Avatar name={name} className="size-28 text-3xl" />
      <div>
        <p className="text-sm font-bold text-ink">{title}</p>
        <p className="mt-1 text-xs leading-relaxed text-muted">{body}</p>
      </div>
    </div>
  );
}
