import Link from "next/link";

const Arrow = () => (
  <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
    <path d="M4 10h12m-5-5 5 5-5 5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export default function Home() {
  return (
    <main className="home-page">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />
      <section className="home-shell">
        <div className="brand-mark">Q</div>
        <p className="eyebrow">INTERNAL KNOWLEDGE</p>
        <h1>Answers your team<br />can stand behind.</h1>
        <p className="home-copy">
          Capture trusted answers, keep them reviewed, and test how the QA Bot
          responds before it reaches your team.
        </p>
        <div className="home-actions">
          <Link className="primary-action" href="/test">
            Test the bot <Arrow />
          </Link>
          <Link className="secondary-action" href="/admin">
            Open QA admin
          </Link>
        </div>
        <div className="home-footnote">
          <span className="pulse-dot" /> Powered by your approved Supabase knowledge base
        </div>
      </section>
    </main>
  );
}

