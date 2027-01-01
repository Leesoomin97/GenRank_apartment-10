import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { OrientationGate } from "@/components/layout/OrientationGate";
import { getConfiguredSiteUrl } from "@/lib/shared/siteUrl";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: getConfiguredSiteUrl(),
  title: "APARTMENT 10 | 브루클린 아파트 취향 탐방",
  description: "브루클린의 10층 아파트를 탐험하며 이웃의 취향과 GenRank 추천을 만나보세요.",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "ko_KR",
    title: "APARTMENT 10 | 브루클린 아파트 취향 탐방",
    description: "브루클린의 10층 아파트를 탐험하며 이웃의 취향과 GenRank 추천을 만나보세요.",
    url: "/",
    siteName: "APARTMENT 10",
  },
  twitter: {
    card: "summary",
    title: "APARTMENT 10 | 브루클린 아파트 취향 탐방",
    description: "브루클린의 10층 아파트를 탐험하며 이웃의 취향과 GenRank 추천을 만나보세요.",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body><OrientationGate>{children}</OrientationGate></body>
    </html>
  );
}
