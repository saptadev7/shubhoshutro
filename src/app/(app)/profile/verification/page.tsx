import Link from "next/link";
import { ArrowLeft, EyeOff, Lock, ShieldCheck } from "lucide-react";
import { AadhaarVerificationForm } from "@/components/app/aadhaar-verification-form";
import { PageHeader } from "@/components/app/profile-bits";
import { AppRow, AppSection, Card } from "@/components/ui/card";
import { getAadhaarConfigStatus } from "@/lib/aadhaar";
import { requireViewer } from "@/lib/data/access";
import { getI18n } from "@/lib/i18n";

export const metadata = { title: "Aadhaar verification" };

export default async function VerificationCenterPage() {
  const viewer = await requireViewer();
  const { locale, t } = await getI18n();
  const isBn = locale === "bn";
  const isVerified = Boolean(viewer.user.aadhaarVerifiedAt);
  const config = getAadhaarConfigStatus();

  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/profile" className="mb-4 inline-flex min-h-10 items-center gap-1.5 text-xs font-medium text-muted hover:text-ink">
        <ArrowLeft className="size-3.5" aria-hidden />
        {t.nav.myProfile}
      </Link>
      <PageHeader
        kicker={isBn ? "নিরাপত্তা ও যাচাই" : "Trust & safety"}
        title={isBn ? "আধার যাচাই" : "Aadhaar verification"}
        subtitle={
          isBn
            ? "যোগাযোগের নম্বর আদান-প্রদান করার আগে সরকারি UIDAI ব্যবস্থার মাধ্যমে পরিচয় যাচাই করুন।"
            : "Verify your identity through the official UIDAI-supported flow before sharing or viewing contact details."
        }
      />

      <div className="space-y-5">
        <Card className="p-5 sm:p-6">
          <AadhaarVerificationForm
            isVerified={isVerified}
            configured={config.configured}
            demoMode={config.demoMode}
          />
        </Card>

        <Card className="p-5 sm:p-6">
          <AppSection title={isBn ? "এটি কীভাবে কাজ করে" : "How it works"}>
            <AppRow
              label={isBn ? "প্রোফাইল দেখা ও খোঁজা" : "Browsing & matching"}
              value={
                isBn
                  ? "আধার যাচাই ছাড়াও আপনার প্রোফাইল দৃশ্যমান থাকবে এবং ম্যাচ খুঁজতে পারবেন।"
                  : "Your profile stays visible and you can browse and express interest without verifying right away."
              }
              action={<ShieldCheck className="size-5 text-moss" aria-hidden />}
            />
            <AppRow
              label={isBn ? "যোগাযোগের নম্বর" : "Contact details"}
              value={
                isBn
                  ? "আধার যাচাই সম্পন্ন না হওয়া পর্যন্ত চ্যাটে মোবাইল নম্বর শেয়ার বা দেখা লক থাকবে।"
                  : "Sharing or viewing phone numbers in chat remains locked until Aadhaar verification is complete."
              }
              action={<Lock className="size-5 text-ink" aria-hidden />}
            />
            <AppRow
              label={isBn ? "গোপনীয়তা" : "Privacy"}
              value={
                isBn
                  ? "কোনো নথি বা সেলফি আপলোড করতে হয় না এবং প্রোফাইলে কোনো যাচাই ব্যাজ দেখানো হয় না।"
                  : "No document uploads or selfies are required, and no public verification badge is displayed on your profile."
              }
              action={<EyeOff className="size-5 text-muted" aria-hidden />}
            />
          </AppSection>
        </Card>
      </div>
    </div>
  );
}
