import type { Metadata } from "next";
import { DonkeyGame } from "@/components/donkey/donkey-game";
import { site } from "@/lib/site";

const title = `Cosmic Donkey — ${site.name}`;
const description =
  "Steer a flying donkey through deep space. Dodge asteroids, solar stars, and drifting planets, collect golden carrots, and chase a high score.";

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
