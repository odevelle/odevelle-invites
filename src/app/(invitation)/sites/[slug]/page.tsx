import type { Metadata } from "next";
import { Suspense } from "react";
import { getPublishedInvitationRecord } from "@/invitation/queries";
import { parsePublishedInvitation } from "@/invitation/parse";
import { InvitationRenderer } from "@/invitation/render";
import { isUsableSlug } from "@/lib/tenant/slug";

/*
 * /sites/[slug]: every invitation renders here. src/proxy.ts rewrites
 * {slug}.odevelle.com to this route and redirects odevelle.com/sites/{slug}
 * to the subdomain (src/lib/tenant/routing.ts).
 *
 * The slug is read inside <Suspense> so Next can serve a static shell
 * instantly and cache each invitation after its first visit. (Consequence: an
 * unknown slug streams a not-found page with status 200 + noindex; the proxy
 * returns real 404s for malformed and reserved hosts.)
 */

export async function generateMetadata({ params }: PageProps<"/sites/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  if (!isUsableSlug(slug)) return {};
  const record = await getPublishedInvitationRecord(slug);
  const parsed = record ? parsePublishedInvitation(record) : null;
  if (!parsed?.ok) {
    const title = record && typeof record === "object" && "title" in record ? String(record.title) : undefined;
    return title ? { title: `${title} · Invitation` } : {};
  }
  // Link previews (WhatsApp, Messages…): the couple, their invitation line and the date.
  const inv = parsed.invitation;
  const when = inv.primaryDate
    ? new Intl.DateTimeFormat(inv.locale, { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" }).format(new Date(`${inv.primaryDate}T12:00:00Z`))
    : undefined;
  const description = [inv.content.invitationLine ?? inv.content.eyebrow, when].filter(Boolean).join(" · ") || undefined;
  return {
    title: `${inv.title} · Invitation`,
    description,
    openGraph: { title: inv.title, description, type: "website" },
  };
}

export default function InvitationPage({ params }: PageProps<"/sites/[slug]">) {
  return (
    <Suspense fallback={<div aria-busy="true" className="min-h-dvh bg-white" />}>
      {params.then(({ slug }) => (
        <InvitationRenderer slug={slug} />
      ))}
    </Suspense>
  );
}
