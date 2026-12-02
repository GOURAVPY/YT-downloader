import { ImageResponse } from "next/og";

// The picture shown when the site link is shared (WhatsApp, Facebook, X, Telegram, Discord)
export const alt = "TubeField – Free YouTube Video & MP3 Downloader";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const ACCENT = "linear-gradient(135deg, #ff3b47, #ff7a45)";

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", padding: "64px 72px",
        background: "radial-gradient(900px 500px at 50% -10%, rgba(255,59,71,.30), transparent 70%), #0b0d12", color: "#eef1f7" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 40, fontWeight: 800 }}>
          <div style={{ width: 68, height: 48, borderRadius: 13, background: ACCENT, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="20" height="24" viewBox="0 0 20 24" style={{ marginLeft: 4 }}><polygon points="0,0 20,12 0,24" fill="#fff" /></svg>
          </div>
          TubeField
        </div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 70, fontSize: 84, fontWeight: 800, lineHeight: 1.05, letterSpacing: -3 }}>
          <div style={{ display: "flex" }}>Download YouTube videos</div>
          <div style={{ display: "flex", backgroundImage: "linear-gradient(90deg, #ff3b47, #ff7a45)", backgroundClip: "text", color: "transparent" }}>in one click</div>
        </div>
        <div style={{ display: "flex", gap: 16, marginTop: "auto", fontSize: 30, color: "#c7cddb" }}>
          {["MP4 up to 4K", "MP3 & M4A", "Search & channels", "Free, no sign-up"].map((t) => (
            <div key={t} style={{ display: "flex", alignItems: "center", flexShrink: 0, whiteSpace: "nowrap", padding: "12px 24px", borderRadius: 14, background: "#141821", border: "2px solid #232938" }}>{t}</div>
          ))}
        </div>
      </div>
    ),
    size
  );
}
