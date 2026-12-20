import type { Metadata } from "next";
import { EmailDesk } from "@/components/email/email-desk";
import { site } from "@/lib/site";
import Link from "next/link";

const title = `Email — ${site.name}`;
const description =
  "Send mail through Brevo, Mailjet, and Resend, with 299/day, 199/day, and 99/day safe caps and a scriptable /api/email/send route.";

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
        <p className="ton-kicker">Mail · Brevo, Mailjet, and Resend</p>
        <h1>Email</h1>
        <p className="ton-lede">
          Compose a message or send from a script. Auto routing uses both free
          tiers and fails over when a provider hits its safe daily cap, a rate
          limit, or a transient error. Caps stay one below each free tier:
          Brevo 299/day, Mailjet 199/day, Resend 99/day, 597/day combined.
        </p>
        <EmailDesk />
      </main>
    </div>
  );
}
