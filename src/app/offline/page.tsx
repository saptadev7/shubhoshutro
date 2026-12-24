import Link from "next/link";
import { WifiOff } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { buttonVariants } from "@/components/ui/button";

export const metadata = { title: "Offline" };

export default function OfflinePage() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-shankha px-6 text-center">
      <Logo variant="dark" className="w-40" />
      <span className="mt-8 flex size-14 items-center justify-center rounded-full border border-line bg-paper">
        <WifiOff className="size-6 text-ink" aria-hidden />
      </span>
      <h1 className="mt-5 font-editorial text-3xl font-bold text-ink">আপনি এখন অফলাইনে আছেন</h1>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">
        You are offline. Reconnect to see new profiles, interests and messages. Messages you send while
        offline are not queued.
      </p>
      <Link href="/home" className={buttonVariants({ className: "mt-6" })}>
        Try again
      </Link>
    </div>
  );
}
