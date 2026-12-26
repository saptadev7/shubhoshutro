import {
  Banknote,
  CheckCircle2,
  Clock,
  ImageOff,
  KeyRound,
  LifeBuoy,
  MapPin,
  PhoneCall,
  Send,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { supportTickets } from "@/db/schema";
import { PageHeader } from "@/components/app/profile-bits";
import { ActionForm, ActionSubmit } from "@/components/ui/action-form";
import { Badge, Card } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { submitSupportTicketAction } from "@/app/actions/safety";
import { requireUser } from "@/lib/data/access";
import { TICKET_CATEGORIES } from "@/lib/domain/constants";
import { formatDate } from "@/lib/format";
import { getI18n } from "@/lib/i18n";

export const metadata = { title: "Help & safety" };

export default async function SafetyPage() {
  const user = await requireUser();
  const { locale, t } = await getI18n();
  const isBn = locale === "bn";
  const db = await getDb();
  const tickets = await db
    .select()
    .from(supportTickets)
    .where(eq(supportTickets.userId, user.id))
    .orderBy(desc(supportTickets.createdAt))
    .limit(30);

  const tips = [
    { icon: Banknote, title: t.safety.tipMoneyTitle, body: t.safety.tipMoneyBody, tone: "sindoor" },
    { icon: KeyRound, title: t.safety.tipOtpTitle, body: t.safety.tipOtpBody, tone: "mustard" },
    { icon: MapPin, title: t.safety.tipMeetTitle, body: t.safety.tipMeetBody, tone: "moss" },
    { icon: ImageOff, title: t.safety.tipPhotoTitle, body: t.safety.tipPhotoBody, tone: "ink" },
  ] as const;

  const toneClass = {
    sindoor: "bg-sindoor-soft text-sindoor border-sindoor/20",
    mustard: "bg-mustard-soft text-ink border-mustard/50",
    moss: "bg-moss-soft text-moss border-moss/20",
    ink: "bg-ink text-mustard border-ink",
  } as const;

  const faqs = [
    { q: t.safety.faq1Q, a: t.safety.faq1A },
    { q: t.safety.faq2Q, a: t.safety.faq2A },
    { q: t.safety.faq3Q, a: t.safety.faq3A },
    { q: t.safety.faq4Q, a: t.safety.faq4A },
  ];

  const ticketMessages = {
    support_submitted: t.safety.supportSubmitted,
    invalid: isBn
      ? "বিষয় (কমপক্ষে ২ অক্ষর) ও বিস্তারিত (কমপক্ষে ৫ অক্ষর) লিখুন।"
      : "Add a subject (at least 2 characters) and a message (at least 5 characters).",
    unauthorized: t.common.error,
  };

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader kicker={t.nav.safety} title={t.safety.title} subtitle={t.safety.subtitle} />

      {/* Emergency strip */}
      <div className="mb-6 flex flex-col gap-4 overflow-hidden rounded-3xl border border-ink bg-ink p-5 text-shankha sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-sindoor text-white">
            <ShieldAlert className="size-5" aria-hidden />
          </span>
          <div>
            <p className="font-editorial text-lg font-bold leading-snug">{t.safety.tipUrgentTitle}</p>
            <p className="mt-1 max-w-xl text-xs leading-relaxed text-shankha/70">{t.safety.tipUrgentBody}</p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2.5">
          <a
            href="tel:112"
            className="inline-flex min-h-11 items-center gap-2 rounded-[10px] bg-mustard px-5 text-sm font-bold text-ink transition-colors active:scale-[0.98] hover:bg-[#ffd233]"
          >
            <PhoneCall className="size-4" aria-hidden />
            112
          </a>
          <a
            href="tel:1930"
            className="inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-shankha/30 px-5 text-sm font-bold text-shankha transition-colors active:scale-[0.98] hover:border-shankha hover:bg-shankha hover:text-ink"
          >
            <PhoneCall className="size-4" aria-hidden />
            1930
          </a>
        </div>
      </div>

      <section aria-labelledby="safety-tips-heading" className="mb-8">
        <h2 id="safety-tips-heading" className="flex items-center gap-2 font-editorial text-2xl font-bold text-ink">
          <ShieldCheck className="size-5 text-sindoor" aria-hidden />
          {t.safety.staySafeTitle}
        </h2>
        <div className="mt-4 grid gap-3.5 sm:grid-cols-2">
          {tips.map((tip) => (
            <Card key={tip.title} className="flex items-start gap-3.5 p-5">
              <span className={`flex size-10 shrink-0 items-center justify-center rounded-full border ${toneClass[tip.tone]}`}>
                <tip.icon className="size-4.5" aria-hidden />
              </span>
              <div>
                <h3 className="text-sm font-bold text-ink">{tip.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted">{tip.body}</p>
              </div>
            </Card>
          ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        {/* Support form */}
        <Card className="p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-paper text-ink">
              <LifeBuoy className="size-4.5" aria-hidden />
            </span>
            <div>
              <h2 className="font-editorial text-xl font-bold text-ink">{t.safety.supportTitle}</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">{t.safety.supportDesc}</p>
            </div>
          </div>

          <ActionForm action={submitSupportTicketAction} messages={ticketMessages} showInline className="mt-5 space-y-4">
            <Field label={t.safety.supportCategory} htmlFor="ticket-category" required>
              <Select id="ticket-category" name="category" defaultValue="safety" required>
                {TICKET_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {t.enums.ticketCategory[category]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t.safety.supportSubject} htmlFor="ticket-subject" required>
              <Input
                id="ticket-subject"
                name="subject"
                required
                minLength={2}
                maxLength={140}
                placeholder={t.safety.supportSubjectPlaceholder}
              />
            </Field>
            <Field label={t.safety.supportMessage} htmlFor="ticket-message" required>
              <Textarea
                id="ticket-message"
                name="message"
                rows={5}
                required
                minLength={5}
                maxLength={2500}
                placeholder={t.safety.supportMessagePlaceholder}
              />
            </Field>
            <Field
              label={t.safety.supportContact}
              htmlFor="ticket-contact"
              hint={
                isBn
                  ? "খালি রাখলে আপনার নিবন্ধিত মোবাইল নম্বরেই আমরা যোগাযোগ করব।"
                  : "If left blank, we will contact you on your registered mobile number."
              }
            >
              <Input
                id="ticket-contact"
                name="contact"
                inputMode="tel"
                maxLength={40}
                defaultValue={user.phone ? `+91 ${user.phone}` : ""}
              />
            </Field>
            <div className="flex justify-end">
              <ActionSubmit pendingText={t.safety.supportSubmitting}>
                <Send aria-hidden />
                {t.safety.supportSubmit}
              </ActionSubmit>
            </div>
          </ActionForm>
        </Card>

        <div className="space-y-6">
          {/* Tickets */}
          <Card className="p-5 sm:p-6">
            <h2 className="font-editorial text-xl font-bold text-ink">{t.safety.ticketsTitle}</h2>
            {tickets.length === 0 ? (
              <p className="mt-3 rounded-2xl border border-dashed border-line-strong bg-paper/50 px-4 py-6 text-center text-sm text-muted">
                {t.safety.noTickets}
              </p>
            ) : (
              <ul className="mt-4 space-y-3">
                {tickets.map((ticket) => (
                  <li key={ticket.id} className="rounded-2xl border border-line bg-paper/40 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="text-sm font-bold text-ink">{ticket.subject}</p>
                      <Badge
                        tone={
                          ticket.status === "open"
                            ? "mustard"
                            : ticket.status === "in_progress"
                              ? "neutral"
                              : "moss"
                        }
                        className="text-[10px]"
                      >
                        {ticket.status === "open" ? (
                          <Clock className="size-2.5" aria-hidden />
                        ) : ticket.status === "resolved" || ticket.status === "closed" ? (
                          <CheckCircle2 className="size-2.5" aria-hidden />
                        ) : null}
                        {t.enums.ticketStatus[ticket.status]}
                      </Badge>
                    </div>
                    <p className="mt-1 text-[11px] text-muted">
                      {t.enums.ticketCategory[ticket.category]} ·{" "}
                      {t.safety.ticketOpened.replace("{date}", formatDate(ticket.createdAt, locale))}
                    </p>
                    <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-ink/75">{ticket.message}</p>
                    {ticket.resolutionNote ? (
                      <div className="mt-3 rounded-xl border border-moss/20 bg-moss-soft/60 px-3 py-2.5">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-moss">{t.safety.ticketReply}</p>
                        <p className="mt-0.5 whitespace-pre-line text-xs leading-relaxed text-ink">
                          {ticket.resolutionNote}
                        </p>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* FAQ */}
          <Card className="p-5 sm:p-6">
            <h2 className="font-editorial text-xl font-bold text-ink">{t.safety.faqTitle}</h2>
            <div className="mt-3 divide-y divide-line">
              {faqs.map((item) => (
                <details key={item.q} className="group py-3.5">
                  <summary className="flex cursor-pointer list-none items-start justify-between gap-3 text-sm font-semibold text-ink">
                    <span>{item.q}</span>
                    <span
                      aria-hidden
                      className="mt-0.5 shrink-0 text-lg leading-none text-muted transition-transform group-open:rotate-45"
                    >
                      +
                    </span>
                  </summary>
                  <p className="mt-2 text-xs leading-relaxed text-muted">{item.a}</p>
                </details>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
