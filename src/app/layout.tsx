import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "Xfluence Finder", description: "Turn a campaign brief into a ranked, explainable X creator shortlist." };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return <html lang="en"><body>{children}</body></html>;
}
