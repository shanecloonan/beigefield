import type { Viewport } from "next";

export const viewport: Viewport = {
  themeColor: "#07061a",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function DonkeyLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
