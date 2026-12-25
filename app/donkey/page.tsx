import type { Metadata } from "next";
import { DonkeyGame } from "@/components/donkey/donkey-game";
import { site } from "@/lib/site";

const title = `Flying Donkey Derby — ${site.name}`;
const description =
  "Race a flying donkey against numbered thoroughbreds through deep space. Read the tote board, break from the gate, draft the slipstream, and chase the photo finish.";

export const metadata: Metadata = {
  title,
  description,
  robots: { index: false, follow: false },
  alternates: {
    canonical: "/donkey",
  },
  openGraph: {
    title,
    description,
    url: `${site.url}/donkey`,
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
  },
};

export default function DonkeyPage() {
  return <DonkeyGame />;
}
