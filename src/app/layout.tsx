import type { Metadata } from "next";
import { Geist, Geist_Mono, Inter } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/common/ui/sonner";
import { Providers } from "./providers";
import { Analytics } from "@vercel/analytics/react";
import { SEO_CONFIG } from "@/common/config/seo";
import { BRANDING_CONFIG } from "@/common/config/branding";
import { CODEBLOCK_CONFIG } from "@/common/config/code-theme";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: SEO_CONFIG.siteName,
  description: SEO_CONFIG.siteDescription,
  icons: { icon: BRANDING_CONFIG.faviconPath },
  other: Object.fromEntries(
    SEO_CONFIG.metaTags.map((tag) => [tag.name, tag.content]),
  ),
  robots: SEO_CONFIG.indexable
    ? { index: true, follow: true }
    : { index: false, follow: false },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className="scroll-smooth"
      suppressHydrationWarning
      style={
        BRANDING_CONFIG.accentColor
          ? ({ "--primary": BRANDING_CONFIG.accentColor } as React.CSSProperties)
          : undefined
      }
    >
      <head>
        <link
          rel="stylesheet"
          href={`/highlight/${CODEBLOCK_CONFIG.theme}.css`}
        />
      </head>
      <body
        className={`${inter.variable} ${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "Organization",
              name: SEO_CONFIG.organization.name,
              url: SEO_CONFIG.organization.url,
              ...(SEO_CONFIG.organization.logo && {
                logo: SEO_CONFIG.organization.logo,
              }),
              sameAs: SEO_CONFIG.organization.sameAs,
            }),
          }}
        />
        <Analytics />
        <Providers>
          {children}
          <Toaster />
        </Providers>
      </body>
    </html>
  );
}
