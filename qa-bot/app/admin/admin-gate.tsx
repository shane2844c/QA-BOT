"use client";

import { FormEvent, useEffect, useState } from "react";
import { AdminClient } from "./admin-client";

export function AdminGate() {
  const [checking, setChecking] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [configured, setConfigured] = useState(true);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const response = await fetch("/api/admin/auth");
        const data = (await response.json()) as { authenticated?: boolean; configured?: boolean };
        if (!active) return;
        setConfigured(data.configured !== false);
        setAuthenticated(Boolean(data.authenticated));
      } catch {
        if (active) setError("Could not verify admin access.");
      } finally {
        if (active) setChecking(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  async function handleLogin(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError("");

    try {
      const response = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not sign in.");
        return;
      }
      setAuthenticated(true);
      setPassword("");
    } catch {
      setError("Could not sign in. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/admin/auth", { method: "DELETE" });
    setAuthenticated(false);
  }

  if (checking) {
    return (
      <main className="admin-main">
        <div className="empty-state"><div className="loader" />Checking admin access…</div>
      </main>
    );
  }

  if (!configured) {
    return (
      <main className="admin-main">
        <section className="login-card">
          <p className="eyebrow">ADMIN ACCESS</p>
          <h1>Password not configured</h1>
          <p>Add <code>QA_ADMIN_PASSWORD</code> to <code>.env.local</code>, then restart the dev server.</p>
        </section>
      </main>
    );
  }

  if (!authenticated) {
    return (
      <main className="admin-main">
        <section className="login-card">
          <p className="eyebrow">COMPLIANCE ACCESS</p>
          <h1>Sign in to QA admin</h1>
          <p>Enter the team password to manage, approve, archive, or delete knowledge base entries.</p>
          <form onSubmit={handleLogin}>
            <label>
              Admin password
              <input
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter password"
              />
            </label>
            {error && <div className="alert error-alert">{error}</div>}
            <button className="primary-button" type="submit" disabled={submitting}>
              {submitting ? "Signing in…" : "Unlock admin"}
            </button>
          </form>
        </section>
      </main>
    );
  }

  return <AdminClient onLogout={() => void handleLogout()} />;
}
