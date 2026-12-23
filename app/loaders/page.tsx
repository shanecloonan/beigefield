import type { Metadata } from "next";
import Link from "next/link";
import { LoadersGallery } from "@/components/loaders/loaders-gallery";
import { site } from "@/lib/site";

const title = `Loaders — ${site.name}`;
const description =
  "A gallery of twelve animated loading indicators: percentage, globe, timer, classic, modern, kinetic, fancy, minimal, Greco logistics, Greco crest, liquid fill, and a segmented terminal bar.";

export const metadata: Metadata = {
  title,
  description,
  robots: { index: false, follow: false },
  alternates: {
    canonical: "/loaders",
  },
  openGraph: {
    title,
    description,
    url: `${site.url}/loaders`,
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
  },
};

export default function LoadersPage() {
  return (
    <div className="page">
      <div className="frame" aria-hidden="true">
        <span className="corner corner-tl" />
        <span className="corner corner-tr" />
        <span className="corner corner-bl" />
        <span className="corner corner-br" />
      </div>
      <main className="ton-main loaders-main">
        <Link className="ton-mark" href="/">
          Beigefield
        </Link>
        <p className="ton-kicker">Motion</p>
        <h1>Loaders</h1>
        <p className="ton-lede">
          Twelve loading indicators to compare side by side. Pause the motion,
          change the tempo, flip the stage, or open any card as a full-page
          wait state.
        </p>
        <LoadersGallery />
      </main>
    </div>
  );
}
