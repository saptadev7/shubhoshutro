import Link from "next/link";
import { ArrowLeft, Eye, EyeOff, Lock, ShieldCheck } from "lucide-react";
import { AadhaarVerificationForm } from "@/components/app/aadhaar-verification-form";
import { PageHeader } from "@/components/app/profile-bits";
import { VisibilityPreferenceForm } from "@/components/app/visibility-choice";
import { AppRow, AppSection, Badge, Card } from "@/components/ui/card";
import { getAadhaarConfigStatus } from "@/lib/aadhaar";
import { requireViewer } from "@/lib/data/access";
import {
  IDENTITY_STATUS_LABELS,
  normalizeIdentityStatus,
} from "@/lib/domain/verification";
import { getI18n } from "@/lib/i18n";

export const metadata = { title: "Verification & privacy" };

export default async function VerificationCenterPage() {
  const viewer = await requireViewer();
  const { locale, t } = await getI18n();
  const isBn = locale === "bn";
  const config = getAadhaarConfigStatus();
  const status = normalizeIdentityStatus(viewer.user);
  const statusLabel = isBn ? IDENTITY_STATUS_LABELS[status].bn : IDENTITY_STATUS_LABELS[status].en;
  const statusTone = status === "verified" ? "moss" : status === "failed" ? "sindoor" : "neutral";

  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/profile" className="mb-4 inline-flex min-h-10 items-center gap-1.5 text-xs font-medium text-muted hover:text-ink">
        <ArrowLeft className="size-3.5" aria-hidden />
        {t.nav.myProfile}
      </Link>
      <PageHeader
        kicker={isBn ? "নিরাপত্তা ও যাচাই" : "Trust & safety"}
        title={isBn ? "যাচাই ও গোপনীয়তা" : "Verification & privacy"}
        subtitle={
          isBn
            ? "আপনার পরিচয় যাচাই ঐচ্ছিক। এখান থেকে যাচাইয়ের অবস্থা দেখুন, যাচাই করুন এবং আপনার প্রোফাইল কারা দেখতে পাবে তা ঠিক করুন।"
            : "Identity verification is optional. See your verification status, verify when you wish, and choose who can discover your profile."
        }
      />

      <div className="space-y-5">
        <Card className="p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-editorial text-xl font-bold text-ink">
              {isBn ? "আধার যাচাই" : "Aadhaar verification"}
            </h2>
            <Badge tone={statusTone}>
              {isBn ? "অবস্থা" : "Status"}: {statusLabel}
            </Badge>
          </div>
          <AadhaarVerificationForm
            status={status}
            consentRecorded={Boolean(viewer.user.identityVerificationConsentAt)}
            configured={config.configured}
            demoMode={config.demoMode}
            enabled={config.enabled}
          />
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="mb-4">
            <h2 className="font-editorial text-xl font-bold text-ink">
              {isBn ? "প্রোফাইল কার কাছে দৃশ্যমান" : "Who can see your profile"}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              {isBn
                ? "এই পছন্দটি সম্পূর্ণ আপনার ইচ্ছাধীন এবং যেকোনো সময় বদলাতে পারবেন। আধার যাচাই না করলেও আপনার প্রোফাইল স্বাভাবিকভাবেই সব সদস্যের কাছে দৃশ্যমান থাকে — কোনো পছন্দ কখনো স্বয়ংক্রিয়ভাবে আরোপ করা হয় না।"
                : "This preference is entirely your choice and can be changed any time. Without verifying Aadhaar your profile stays visible to everyone as usual — no preference is ever applied automatically."}
            </p>
          </div>
          <VisibilityPreferenceForm current={viewer.profile.discoveryAudience} />
        </Card>

        <Card className="p-5 sm:p-6">
          <AppSection title={isBn ? "এটি কীভাবে কাজ করে" : "How it works"}>
            <AppRow
              label={isBn ? "প্রোফাইল দেখা ও খোঁজা" : "Browsing & matching"}
              value={
                isBn
                  ? "আধার যাচাই ছাড়াও আপনার প্রোফাইল দৃশ্যমান থাকবে এবং আপনি ম্যাচ খুঁজতে পারবেন।"
                  : "Your profile stays visible and you can browse and express interest without verifying right away."
              }
              action={<ShieldCheck className="size-5 text-moss" aria-hidden />}
            />
            <AppRow
              label={isBn ? "যোগাযোগের নম্বর (চ্যাটের একটি বৈশিষ্ট্য)" : "Contact details (a chat feature)"}
              value={
                isBn
                  ? "চ্যাটে মোবাইল নম্বর শেয়ার বা দেখা শুধু আধার-যাচাইকৃত সদস্যদের জন্য খোলা থাকে। এটি শুধু ওই সুবিধাটির শর্ত — সাধারণ ব্যবহারের জন্য যাচাই বাধ্যতামূলক নয়।"
                  : "Sharing or viewing phone numbers in chat is available only to Aadhaar-verified members. This is a requirement of that one feature — not a general access restriction."
              }
              action={<Lock className="size-5 text-ink" aria-hidden />}
            />
            <AppRow
              label={isBn ? "গোপনীয়তা" : "Privacy"}
              value={
                isBn
                  ? "কোনো নথি বা সেলফি আপলোড করতে হয় না। আধার নম্বর কোথাও সংরক্ষণ বা প্রদর্শিত হয় না; অন্য সদস্যরা শুধু যাচাইকৃত (হ্যাঁ/না) দেখতে পান।"
                  : "No document uploads or selfies are required. Aadhaar numbers are never stored or shown; other members only see a verified yes/no."
              }
              action={<EyeOff className="size-5 text-muted" aria-hidden />}
            />
            <AppRow
              label={isBn ? "বিকল্প পথ" : "Alternatives"}
              value={
                isBn
                  ? "যাচাই না করেও সব সাধারণ সুবিধা ব্যবহার করতে পারবেন। মোবাইল নম্বর যাচাই ও প্রোফাইল পর্যালোচনা ইতিমধ্যেই আস্থা তৈরিতে সহায়তা করে।"
                  : "You can use every general feature without verifying. Phone verification and profile review already help build trust."
              }
              action={<Eye className="size-5 text-muted" aria-hidden />}
            />
          </AppSection>
        </Card>
      </div>
    </div>
  );
}
