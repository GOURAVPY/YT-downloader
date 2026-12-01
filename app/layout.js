import "./globals.css";

export const metadata = {
  title: "TubeField – Free YouTube Video & MP3 Downloader",
  description: "Paste a YouTube link, a channel link, or search. Download MP4 up to 4K or MP3 audio. Fast, free, no sign-up.",
};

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
