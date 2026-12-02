import "./globals.css";
import { headers } from "next/headers";

// Site address from SITE_URL, or from the request, so share links work on any domain
async function siteUrl() {
  if (process.env.SITE_URL) return process.env.SITE_URL;
  const h = await headers();
  return `${h.get("x-forwarded-proto") || "http"}://${h.get("x-forwarded-host") || h.get("host") || "localhost:3000"}`;
}
const TITLE = "TubeField – Free YouTube Video & MP3 Downloader";
const DESC = "Paste a YouTube link, a channel link, or search. Download MP4 up to 4K or MP3 audio. Fast, free, no sign-up.";
const OG_IMAGE = { url: "/og", width: 1200, height: 630, type: "image/png", alt: TITLE };

export const generateMetadata = async () => ({
  metadataBase: new URL(await siteUrl()),
  title: TITLE,
  description: DESC,
  openGraph: { type: "website", url: "/", siteName: "TubeField", title: TITLE, description: DESC, locale: "en_US", images: [OG_IMAGE] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC, images: [OG_IMAGE] },
  keywords: ["YouTube downloader", "YouTube to MP4", "YouTube to MP3", "4K video download", "free video downloader"],
  alternates: { canonical: "/" },
});

export const viewport = { themeColor: "#0b0d12" };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;800&display=swap" rel="stylesheet" />
      </head>
      <body>
        <header>
          <a href="/" className="logo" style={{ textDecoration: "none" }}><i></i>TubeField</a>
          <nav><a href="/#how">How it works</a><a href="/#faq">FAQ</a><a href="/dmca">DMCA</a></nav>
        </header>
        {children}
        <footer>
          TubeField is not affiliated with YouTube or Google. Download only content you have the right to use.<br />
          <a href="/terms">Terms</a> · <a href="/dmca">DMCA / Copyright</a> · © {new Date().getFullYear()} TubeField
        </footer>
      </body>
    </html>
  );
}
