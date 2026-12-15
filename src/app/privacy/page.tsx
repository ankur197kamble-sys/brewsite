import type { ReactNode } from "react";
import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { appFonts } from "@/app/app/fonts";
import { SiteMark } from "@/app/components/site-mark";
import { cafe as fallbackCafe } from "@/app/data/cafe";
import { getCachedCafe } from "@/app/db/public-cache";
import { getSiteCafe, telHref, whatsappHref, type SiteCafe } from "@/app/lib/site-cafe";
import { isPreview } from "@/app/lib/site-mode";
import { getPublicCafeId } from "@/app/lib/tenant";

export const dynamic = "force-dynamic";

export const viewport: Viewport = { themeColor: "#1e140f" };

/** Change this date whenever the wording below changes. */
const LAST_UPDATED = "9 December 2026";

/**
 * The café's own details, or null. A legal notice must never name the demo
 * café, so unlike the homepage there is no fallback to placeholder details.
 */
async function loadCafe(): Promise<SiteCafe | null> {
  try {
    const row = await getCachedCafe(getPublicCafeId());
    return row ? getSiteCafe(row, fallbackCafe) : null;
  } catch (error) {
    console.error("Failed to load café for the privacy notice:", error);
    return null;
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const siteCafe = await loadCafe();
  const name = siteCafe?.name ?? "This café";
  return {
    title: `Privacy notice · ${name}`,
    description: `How ${name} uses the details you share when you order.`,
    ...(isPreview ? { robots: { index: false, follow: false } } : {}),
  };
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="font-display text-[1.75rem] text-[#f3e3d0] sm:text-[2rem]">{title}</h2>
      <div className="mt-4 space-y-4 leading-relaxed">{children}</div>
    </section>
  );
}

const linkClass = "link-underline text-[#f3e3d0]";

export default async function PrivacyPage() {
  const siteCafe = await loadCafe();
  const name = siteCafe?.name ?? "this café";
  const address = siteCafe?.address.join(", ");

  const digits = (value: string | null) => (value ?? "").replace(/\D/g, "").slice(-10);
  const whatsapp = siteCafe?.whatsapp ?? null;
  const phone = siteCafe?.phone ?? null;
  const sameNumber = Boolean(whatsapp && phone && digits(whatsapp) === digits(phone));

  const contact =
    phone && sameNumber ? (
      <>
        call or WhatsApp{" "}
        <a href={telHref(phone)} className={linkClass}>
          {phone}
        </a>
        , or ask at the counter
      </>
    ) : whatsapp || phone ? (
      <>
        {whatsapp && (
          <>
            WhatsApp{" "}
            <a href={whatsappHref(whatsapp)} className={linkClass} target="_blank" rel="noreferrer">
              {whatsapp}
            </a>
          </>
        )}
        {whatsapp && phone && " or "}
        {phone && (
          <>
            call{" "}
            <a href={telHref(phone)} className={linkClass}>
              {phone}
            </a>
          </>
        )}
        , or ask at the counter
      </>
    ) : (
      <>ask at the counter</>
    );

  return (
    <main className={`app-theme site-dusk ${appFonts} min-h-screen overflow-x-clip bg-[#1e140f] text-[var(--ink-muted)]`}>
      <header className="shell flex flex-wrap items-center justify-between gap-x-6 gap-y-3 pt-7 lg:pt-10">
        <Link href="/" aria-label={`${siteCafe?.name ?? "Home"}: home page`}>
          <SiteMark name={siteCafe?.name ?? "Home"} className="text-[#f3e3d0]" />
        </Link>
        <Link href="/" className={`${linkClass} text-sm`}>
          Back to the website
        </Link>
      </header>

      <article className="mx-auto max-w-2xl px-[var(--gutter)] pt-14 pb-20 text-base sm:text-lg">
        <p className="eyebrow text-[var(--ink-muted)]">Last updated {LAST_UPDATED}</p>
        <h1 className="font-display mt-5 text-[2.6rem] text-[#f3e3d0] sm:text-[3.4rem]">Privacy notice</h1>
        <p className="mt-6 leading-relaxed">
          This notice explains, in simple words, what details {name} collects when you use this website or
          order from your table, why we need them, and the choices you have. It follows India&apos;s Digital
          Personal Data Protection Act, 2023.
        </p>

        <Section title="Who we are">
          <p>
            {name}
            {address ? `, ${address}` : ""} decides how your details are used. In the law&apos;s words, we are
            the &ldquo;Data Fiduciary&rdquo;. To reach us about your details, {contact}.
          </p>
        </Section>

        <Section title="What we collect, and why">
          <ul className="list-disc space-y-3 pl-6">
            <li>
              <strong className="text-[#f3e3d0]">Your name</strong>, so staff know whose order is ready.
            </li>
            <li>
              <strong className="text-[#f3e3d0]">Your order</strong>: the dishes, your table, the time and any
              note for the kitchen, so we can make and serve it.
            </li>
            <li>
              <strong className="text-[#f3e3d0]">Your mobile number, only if you choose loyalty stamps</strong>,
              so your stamps are saved and you can claim your free treat. You can order without it.
            </li>
            <li>
              <strong className="text-[#f3e3d0]">Scrambled network and device codes</strong>, made from your
              internet connection and phone in a way that can&apos;t be turned back into them. We use them only
              to stop fake or spam orders.
            </li>
          </ul>
          <p>
            We don&apos;t ask for payment details online: you pay at the counter. We don&apos;t use advertising or
            tracking cookies, and we never sell your details or send you marketing messages.
          </p>
        </Section>

        <Section title="Saved on your own phone">
          <p>
            To save you typing, the ordering app remembers your name, your number (if you gave it), your cart
            and your recent orders on your own phone. Clearing your browser&apos;s site data removes them.
          </p>
        </Section>

        <Section title="Your consent">
          <p>
            By placing an order you agree to us using your name and order as described here. Ticking
            &ldquo;Collect a loyalty stamp&rdquo; is your consent for us to keep your mobile number for stamps.
            You can withdraw that consent at any time, as easily as you gave it: just {contact}, and we will
            delete your number and stamps and remove your number from your past orders.
          </p>
          <p>Loyalty stamps are for customers aged 18 or over. Younger customers can still order with just a name.</p>
        </Section>

        <Section title="Who else handles your details">
          <p>
            Only {name}&apos;s staff see your order. The website runs on trusted service providers that store
            the details for us and may not use them for anything else: BrewSite (the ordering system), Vercel
            (website hosting) and Neon (the database). Their servers are in Singapore.
          </p>
          <p>We share details with the government only if the law requires it.</p>
        </Section>

        <Section title="How long we keep them">
          <p>
            Orders are kept as part of the café&apos;s sales records. Your loyalty number and stamps are kept
            while you use them, until you ask us to delete them.
          </p>
        </Section>

        <Section title="How we protect them">
          <p>
            Everything travels over an encrypted (https) connection, staff sign-ins are protected, and each
            café can only ever see its own customers&apos; details.
          </p>
        </Section>

        <Section title="Your rights">
          <ul className="list-disc space-y-3 pl-6">
            <li>Ask what details we hold about you and how we use them.</li>
            <li>Ask us to correct or delete them.</li>
            <li>Withdraw your consent for loyalty stamps.</li>
            <li>Name someone to use these rights for you if you die or can&apos;t act for yourself.</li>
            <li>Complain to us, and we will reply as soon as we can, and within 90 days at most.</li>
          </ul>
          <p>
            To use any of these rights, {contact}. If you&apos;re not happy with our answer, you can complain to
            the Data Protection Board of India.
          </p>
        </Section>

        <Section title="Changes to this notice">
          <p>If we change how we use your details, we will update this page and the date at the top.</p>
        </Section>
      </article>
    </main>
  );
}
