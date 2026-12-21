import type { Metadata } from "next";
import { EmailDesk } from "@/components/email/email-desk";
import { site } from "@/lib/site";
import Link from "next/link";

const title = `Email — ${site.name}`;
const description =
  "Upload a spreadsheet of opt-in emails, write a message, and send bursts of 40. Auto routing uses the configured free-tier providers and a scriptable /api/email/send route.";

export const metadata: Metadata = {
  title,
  description,
  robots: { index: false, follow: false },
  alternates: {
    canonical: "/email",
  },
  openGraph: {
    title,
    description,
    url: `${site.url}/email`,
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
  },
};

export default function EmailPage() {
  return (
    <div className="page">
      <div className="frame" aria-hidden="true">
        <span className="corner corner-tl" />
        <span className="corner corner-tr" />
        <span className="corner corner-bl" />
        <span className="corner corner-br" />
      </div>
      <main className="ton-main">
        <Link className="ton-mark" href="/">
          Beigefield
        </Link>
        <p className="ton-kicker">Mail</p>
        <h1>Email</h1>
        <p className="ton-lede">
          Drop a spreadsheet, write the message, and send the next 40 addresses
          from the stored list. Subject, provider, and API details stay folded
          away until you need them.
        </p>
        <EmailDesk />
      </main>
    </div>
  );
}
