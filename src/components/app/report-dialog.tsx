"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Flag, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { reportProfileAction } from "@/app/actions/interests";
import { Button, type ButtonProps } from "@/components/ui/button";
import { DialogPopup } from "@/components/ui/dialog";
import { Label, Select, Textarea } from "@/components/ui/form";
import { useI18n } from "@/lib/i18n/client";
import { REPORT_CATEGORIES } from "@/lib/domain/constants";

export function ReportDialog({
  targetProfileId,
  targetName,
  reportedMessageId,
  triggerLabel,
  triggerVariant = "ghost",
  triggerSize = "sm",
  triggerClassName,
}: {
  targetProfileId: string;
  targetName: string;
  reportedMessageId?: string;
  triggerLabel?: string;
  triggerVariant?: ButtonProps["variant"];
  triggerSize?: ButtonProps["size"];
  triggerClassName?: string;
}) {
  const { t, locale } = useI18n();
  const isBn = locale === "bn";
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState("fake_profile");
  const [details, setDetails] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const submit = () => {
    setError(null);
    const formData = new FormData();
    formData.set("reportedProfileId", targetProfileId);
    formData.set("category", category);
    formData.set("details", details);
    if (reportedMessageId) formData.set("reportedMessageId", reportedMessageId);
    startTransition(async () => {
      const result = await reportProfileAction(null, formData);
      if (!result?.ok) {
        setError(t.common.error);
        return;
      }
      setOpen(false);
      toast.success(isBn ? "রিপোর্ট পেয়েছি। নিরাপত্তার জন্য এই সদস্যকে ব্লক করা হয়েছে।" : "Report received. This member has been blocked for your safety.");
      router.push("/home");
      router.refresh();
    });
  };

  return (
    <>
      <Button
        type="button"
        variant={triggerVariant}
        size={triggerSize}
        className={triggerClassName}
        onClick={() => setOpen(true)}
      >
        <Flag aria-hidden />
        {triggerLabel ?? t.profile.report}
      </Button>
      <DialogPopup
        open={open}
        onOpenChange={setOpen}
        title={t.profile.reportTitle}
        description={
          isBn
            ? `${targetName}-এর বিষয়ে আমাদের নিরাপত্তা টিমকে জানান।`
            : `Tell our safety team what happened with ${targetName}.`
        }
        closeLabel={t.common.close}
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="report-category">{t.profile.reportReason}</Label>
            <Select id="report-category" value={category} onChange={(event) => setCategory(event.target.value)}>
              {REPORT_CATEGORIES.map((item) => (
                <option key={item} value={item}>{t.enums.reportCategory[item]}</option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="report-details">{t.profile.reportDetails}</Label>
            <Textarea
              id="report-details"
              rows={4}
              value={details}
              onChange={(event) => setDetails(event.target.value)}
              maxLength={1500}
              placeholder={t.profile.reportDetailsPlaceholder}
            />
          </div>
          <p className="rounded-xl border border-line bg-paper px-3.5 py-2.5 text-xs leading-relaxed text-muted">
            {t.profile.reportAlsoBlocks}
          </p>
          {error ? <p role="alert" className="text-xs font-medium text-sindoor">{error}</p> : null}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
              {t.common.cancel}
            </Button>
            <Button type="button" variant="danger" onClick={submit} disabled={pending}>
              {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Flag aria-hidden />}
              {t.profile.reportSubmit}
            </Button>
          </div>
        </div>
      </DialogPopup>
    </>
  );
}
