"use client";

import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button, type ButtonProps } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/client";

export function DownloadBiodataButton({
  label,
  variant = "outline",
  size = "sm",
}: {
  label?: string;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
}) {
  const { locale } = useI18n();
  const isBn = locale === "bn";
  const [busy, setBusy] = useState(false);
  const text = label ?? (isBn ? "বায়োডাটা ডাউনলোড" : "Download biodata");

  const download = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/me/biodata", { cache: "no-store" });
      if (!response.ok) throw new Error(String(response.status));
      const blob = await response.blob();
      const disposition = response.headers.get("Content-Disposition") ?? "";
      const match = /filename="([^"]+)"/.exec(disposition);
      const filename = match?.[1] ?? "biodata.html";
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      toast.success(isBn ? "বায়োডাটা ডাউনলোড হয়েছে।" : "Biodata downloaded.");
    } catch {
      toast.error(
        isBn
          ? "বায়োডাটা ডাউনলোড করা যায়নি। আবার চেষ্টা করুন।"
          : "Could not download biodata. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button type="button" variant={variant} size={size} onClick={download} disabled={busy}>
      {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Download aria-hidden />}
      {text}
    </Button>
  );
}
