import Link from "next/link";

export function AppHeader({ active }: { active: "admin" | "test" }) {
  return (
    <header className="app-header">
      <Link className="app-brand" href="/">
        <span className="mini-mark">Q</span>
        <span>QA Bot</span>
      </Link>
      <nav aria-label="Primary navigation">
        <Link className={active === "test" ? "active" : ""} href="/test">Test bot</Link>
        <Link className={active === "admin" ? "active" : ""} href="/admin">QA admin</Link>
      </nav>
    </header>
  );
}

