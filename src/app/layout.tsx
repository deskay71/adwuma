import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Adwuma — your AI job-application agent",
    template: "%s · Adwuma",
  },
  description:
    "Upload your CV and portfolio. Adwuma finds matching remote and on-site jobs in Ghana and beyond, writes human cold emails, applies for you, and tracks every reply.",
  keywords: ["job agent", "Ghana jobs", "remote jobs", "cold email", "job application automation"],
  openGraph: {
    title: "Adwuma — your AI job-application agent",
    description:
      "Adwuma reads your CV, finds the right jobs, writes cold emails that sound human, applies, and tracks interviews.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#0e3b2c",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
