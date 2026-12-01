export const metadata = { title: "DMCA / Copyright – TubeField" };
export const dynamic = "force-dynamic";

export default function Dmca() {
  const email = process.env.CONTACT_EMAIL || "dmca@yourdomain.com";
  return (
    <div className="legal">
      <h1>DMCA / Copyright policy</h1>
      <p>TubeField does not host, store or index any videos. Files are processed on request and deleted from our server automatically within a short time.</p>
      <p>We respect copyright. If you are a copyright owner and believe content made available through this tool infringes your rights, contact us and we will act quickly.</p>
      <h2>How to send a notice</h2>
      <p>Email <a href={`mailto:${email}`}>{email}</a> with:</p>
      <ul style={{ paddingLeft: 20 }}>
        <li>The work you own and the YouTube URL(s) involved</li>
        <li>Your name, organisation and contact details</li>
        <li>A statement that you have a good-faith belief the use is not authorised</li>
        <li>A statement, under penalty of perjury, that your notice is accurate and you are the owner or authorised to act for the owner</li>
        <li>Your physical or electronic signature</li>
      </ul>
      <p>On a valid notice we can block the listed URLs from being processed by this service.</p>
    </div>
  );
}
