import Downloader from "./Downloader";

export default function Home() {
  return (
    <main>
      <h1>Download YouTube videos <span>in one click</span></h1>
      <p className="sub">Paste a YouTube link, a channel link, or just search. Get MP4 up to 4K or MP3 audio. Free, fast, no sign-up.</p>

      <Downloader />

      <section className="feat">
        <div><h3>Up to 4K quality</h3><p>Choose 144p to 4K. Video and audio are merged into one MP4.</p></div>
        <div><h3>MP3 &amp; M4A audio</h3><p>Turn any video into a 192 kbps MP3 for music or podcasts.</p></div>
        <div><h3>Search &amp; channels</h3><p>Search YouTube or paste a channel link to browse and pick videos.</p></div>
      </section>

      <section className="how" id="how">
        <h2>How it works</h2>
        <ol>
          <li>Copy the video link from YouTube (Share → Copy link), or type what you&apos;re looking for.</li>
          <li>Paste it in the box above and press Go.</li>
          <li>Pick a quality. Your file starts downloading automatically.</li>
        </ol>
      </section>

      <section className="faq" id="faq">
        <h2>FAQ</h2>
        <details><summary>Is it free?</summary><p>Yes. No account or app needed — it works in your browser on phone or desktop.</p></details>
        <details><summary>Why is a quality missing or different?</summary><p>We can only offer the qualities the uploader made available. If a quality isn&apos;t there, you get the closest one below it.</p></details>
        <details><summary>Can I download long videos?</summary><p>Videos up to the limit shown on the result card are supported.</p></details>
        <details><summary>Is downloading allowed?</summary><p>Only download videos you own, that are licensed for reuse (e.g. Creative Commons), or that you have the owner&apos;s permission to save. Respect copyright and YouTube&apos;s terms.</p></details>
      </section>
    </main>
  );
}
