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
            <div style={{ width: 0, height: 0, marginLeft: 5, borderLeft: "18px solid #fff", borderTop: "12px solid transparent", borderBottom: "12px solid transparent" }} />
          </div>
          TubeField
        </div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 70, fontSize: 84, fontWeight: 800, lineHeight: 1.05, letterSpacing: -3 }}>
          <div style={{ display: "flex" }}>Download YouTube videos</div>
          <div style={{ display: "flex", backgroundImage: "linear-gradient(90deg, #ff3b47, #ff7a45)", backgroundClip: "text", color: "transparent" }}>in one click</div>
        </div>
      </div>
    ),
    size
  );
}
