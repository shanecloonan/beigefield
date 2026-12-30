import type { Metadata } from "next";
import BugBountyApp from "./bugbounty-app";

export const metadata: Metadata = {
  title: "Bug Bounty",
  description: "Fused Ethereum scanner. Local simulation only. Not a verdict.",
  robots: { index: false, follow: false },
};

export default function BugBountyPage() {
  return <BugBountyApp />;
}
