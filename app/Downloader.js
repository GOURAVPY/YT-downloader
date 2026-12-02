"use client";

import { useEffect, useRef, useState } from "react";

const VIDEO_RE = /(youtube\.com\/(watch\?(.*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)[\w-]{11}/;
const CHANNEL_RE = /youtube\.com\/(@[\w.\-]+|channel\/UC[\w-]{22}|c\/[\w.\-]+|user\/[\w.\-]+)|^@[\w.\-]+$/;

const fmtDur = (s) => {
  s = Math.round(s || 0);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0");
};
const fmtNum = (n) =>
  n == null ? "" : n >= 1e9 ? (n / 1e9).toFixed(1) + "B" : n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1e3 ? (n / 1e3).toFixed(1) + "K" : String(n);
const fmtSize = (b) => (!b ? "" : b > 1e9 ? (b / 1e9).toFixed(2) + " GB" : (b / 1e6).toFixed(1) + " MB");

async function api(path, opts) {
  const r = await fetch(path, opts);
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error?.message || "Something went wrong. Please try again.");
  return d;
}

function OptionButton({ opt, video, disabled }) {
  const [state, setState] = useState({ phase: "idle" });
  const alive = useRef(true);
  // set true on every mount: React's dev double-mount runs the cleanup once, which would leave this false
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  async function start() {
    setState({ phase: "starting" });
    try {
      let job = await api("/api/v1/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: video.url, format: opt.id }),
      });
      while (!["done", "error", "cancelled"].includes(job.status)) {
        if (!alive.current) return;
        setState({ phase: job.status, progress: job.progress, position: job.position });
        await new Promise((r) => setTimeout(r, 1000));
        job = await api(`/api/v1/jobs/${job.job_id}`);
      }
      if (job.status !== "done") throw new Error(job.error?.message || "Download failed.");
      const a = document.createElement("a");
      a.href = job.file_url;
      a.download = job.filename || "";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setState({ phase: "done", size: job.size });
    } catch (e) {
      setState({ phase: "error", message: e.message });
    }
  }

  const busy = ["starting", "queued", "downloading", "processing"].includes(state.phase);
  let text = <>{opt.label}{opt.hd && <b>HD</b>}</>;
  if (state.phase === "starting") text = <><span className="spin" /> Starting…</>;
  if (state.phase === "queued") text = <><span className="spin" /> In queue{state.position ? ` (#${state.position})` : ""}…</>;
  if (state.phase === "downloading") text = <><span className="spin" /> {Math.round(state.progress || 0)}%</>;
  if (state.phase === "processing") text = <><span className="spin" /> Finishing…</>;
  if (state.phase === "done") text = <>✓ {opt.label} {state.size ? `· ${fmtSize(state.size)}` : ""}</>;

  return (
    <div>
      <button type="button" className={`opt${busy ? " busy" : ""}${state.phase === "done" ? " done" : ""}`} disabled={disabled} onClick={start}>
        {text}
      </button>
      {state.phase === "downloading" && <div className="bar"><i style={{ width: `${state.progress || 0}%` }} /></div>}
      {state.phase === "error" && <div style={{ color: "#ff8a8a", fontSize: 12, marginTop: 6, maxWidth: 220 }}>{state.message}</div>}
    </div>
  );
}

function VideoCard({ video }) {
  const [thumb, setThumb] = useState(video.thumbnail);
  useEffect(() => setThumb(video.thumbnail), [video.thumbnail]);
  const vopts = video.options.filter((o) => o.kind === "video");
  const aopts = video.options.filter((o) => o.kind === "audio");
  // last download error, shown under the row it came from ({kind, text})
  const [err, setErr] = useState(null);
  useEffect(() => setErr(null), [video.id]);
  const errLine = (kind) => err?.kind === kind && <div className="opterr" role="alert">{err.text}</div>;
  return (
    <section className="result show">
      <div className="thumb">
        <img src={thumb} alt="" onError={() => thumb !== video.thumbnail_fallback && setThumb(video.thumbnail_fallback)} />
        <span className="dur">{fmtDur(video.duration)}</span>
      </div>
      <div className="meta">
        <h2>{video.title}</h2>
        <div className="ch">{[video.channel, video.views != null ? fmtNum(video.views) + " views" : ""].filter(Boolean).join(" · ")}</div>
        <div className="grp">Video (MP4)</div>
        <div className="opts">{vopts.map((o) => <OptionButton key={video.id + o.id} opt={o} video={video} disabled={video.too_long} onError={setErr} />)}</div>
        {errLine("video")}
        <div className="grp">Audio</div>
        <div className="opts">{aopts.map((o) => <OptionButton key={video.id + o.id} opt={o} video={video} disabled={video.too_long} onError={setErr} />)}</div>
        {errLine("audio")}
        <div className="grp">Thumbnail</div>
        <div className="opts">
          <a className="opt" href={thumb} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "none" }}>Thumbnail JPG</a>
        </div>
        <p className="note">
          {video.too_long
            ? `This video is longer than ${video.max_minutes} minutes and can't be downloaded here.`
            : "HD downloads can take 10–60 seconds to prepare. Keep this tab open."}
        </p>
      </div>
    </section>
  );
}

export default function Downloader() {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [video, setVideo] = useState(null);
  const [list, setList] = useState(null); // {kind, q, items, next, channel}
  const [moreLoading, setMoreLoading] = useState(false);

  async function showVideo(url) {
    setErr("");
    setVideo(null);
    const d = await api("/api/v1/info", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url }) });
    setVideo({ ...d, url });
  }

  async function loadList(kind, q, pageToken) {
    const p = new URLSearchParams(kind === "search" ? { q } : { url: q });
    if (pageToken) p.set("page_token", pageToken);
    return api(`/api/v1/${kind}?${p}`);
  }

  async function submit(e) {
    e?.preventDefault();
    const t = text.trim();
    if (!t) return;
    setErr("");
    setLoading(true);
    try {
      if (VIDEO_RE.test(t)) {
        await showVideo(t);
      } else {
        setVideo(null);
        const kind = CHANNEL_RE.test(t) ? "channel" : "search";
        const d = await loadList(kind, t);
        setList({ kind, q: t, items: d.items, next: d.next_page_token, channel: d.channel });
      }
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setLoading(false);
    }
  }

  async function more() {
    setMoreLoading(true);
    try {
      const d = await loadList(list.kind, list.q, list.next);
      setList((l) => ({ ...l, items: [...l.items, ...d.items], next: d.next_page_token }));
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setMoreLoading(false);
    }
  }

  async function paste() {
    try { setText((await navigator.clipboard.readText()).trim()); } catch {}
  }

  // support /?url=... share links
  useEffect(() => {
    const pre = new URLSearchParams(location.search).get("url");
    if (pre) setText(pre);
  }, []);
  const autoRan = useRef(false);
  useEffect(() => {
    if (!autoRan.current && text && new URLSearchParams(location.search).get("url") === text) {
      autoRan.current = true;
      submit();
    }
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <form onSubmit={submit} id="f">
        <input id="url" type="text" value={text} onChange={(e) => setText(e.target.value)}
          placeholder="Paste a video or channel link, or search YouTube…" autoComplete="off" required />
        <button type="button" className="paste" onClick={paste}>Paste</button>
        <button className="go" id="go" disabled={loading}>{loading ? <span className="spin" /> : "Go"}</button>
      </form>
      <div className="err" id="err">{err}</div>

      {video && <VideoCard video={video} />}

      {list && (
        <section className="list show">
          <div className="lhead">
            {list.kind === "channel" && list.channel ? (
              <>
                {list.channel.thumbnail && <img src={list.channel.thumbnail} alt="" />}
                <div><b>{list.channel.title}</b>{fmtNum(list.channel.subscribers)} subscribers · {list.channel.video_count} videos</div>
              </>
            ) : (
              <div>Results for <b style={{ display: "inline" }}>“{list.q}”</b></div>
            )}
          </div>
          <div className="grid">
            {list.items.map((v) => (
              <button key={v.id} type="button" className="card"
                onClick={() => {
                  setText(v.url);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                  setLoading(true);
                  showVideo(v.url).catch((ex) => setErr(ex.message)).finally(() => setLoading(false));
                }}>
                <div className="im">
                  <img loading="lazy" src={v.thumbnail || `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`} alt="" />
                  <span className="dur">{fmtDur(v.duration)}</span>
                </div>
                <div className="t">{v.title}</div>
                <div className="s">{[v.channel, v.views != null ? fmtNum(v.views) + " views" : ""].filter(Boolean).join(" · ")}</div>
              </button>
            ))}
          </div>
          {list.next && (
            <button type="button" className="more show" onClick={more} disabled={moreLoading}>
              {moreLoading ? "Loading…" : "Load more"}
            </button>
          )}
        </section>
      )}
    </>
  );
}
