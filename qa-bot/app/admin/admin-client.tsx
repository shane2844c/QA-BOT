"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/src/lib/supabase";
import type { QAEntry, QAStatus, UnansweredQuestion } from "@/src/lib/types";

type EntryForm = { question: string; answer: string; keywords: string };
const emptyForm: EntryForm = { question: "", answer: "", keywords: "" };

function SearchIcon() {
  return <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" stroke="currentColor" strokeWidth="1.6"/><path d="m13 13 4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/></svg>;
}

function PlusIcon() {
  return <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M10 4v12M4 10h12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>;
}

function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "short", year: "numeric" }).format(new Date(date));
}

function formatDateTime(date: string) {
  return new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(date));
}

export function AdminClient({ onLogout }: { onLogout: () => void }) {
  const [entries, setEntries] = useState<QAEntry[]>([]);
  const [unansweredQueue, setUnansweredQueue] = useState<UnansweredQuestion[]>([]);
  const [queueCount, setQueueCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | QAStatus>("all");
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState<EntryForm>(emptyForm);
  const [editing, setEditing] = useState<QAEntry | null>(null);
  const [sourceUnanswered, setSourceUnanswered] = useState<UnansweredQuestion | null>(null);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    const [entriesResult, queueResult] = await Promise.all([
      supabase.from("qa_entries").select("*").order("updated_at", { ascending: false }),
      supabase.from("unanswered_questions").select("*").eq("status", "open").order("last_asked_at", { ascending: false }),
    ]);
    if (entriesResult.error) {
      setError("Could not load QA entries. Run supabase/schema.sql in your Supabase SQL editor, then refresh.");
    } else {
      setEntries((entriesResult.data ?? []) as QAEntry[]);
      setError("");
    }
    if (queueResult.error) {
      setUnansweredQueue([]);
      setQueueCount(0);
    } else {
      const queue = (queueResult.data ?? []) as UnansweredQuestion[];
      setUnansweredQueue(queue);
      setQueueCount(queue.length);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadData(), 0);
    return () => window.clearTimeout(timer);
  }, [loadData]);

  const counts = useMemo(() => ({
    all: entries.length,
    draft: entries.filter((entry) => entry.status === "draft").length,
    approved: entries.filter((entry) => entry.status === "approved").length,
    archived: entries.filter((entry) => entry.status === "archived").length,
  }), [entries]);

  const filteredEntries = useMemo(() => {
    const needle = query.toLowerCase().trim();
    return entries.filter((entry) => {
      const matchesStatus = filter === "all" || entry.status === filter;
      const matchesQuery = !needle || `${entry.question} ${entry.answer} ${entry.keywords.join(" ")}`.toLowerCase().includes(needle);
      return matchesStatus && matchesQuery;
    });
  }, [entries, filter, query]);

  function parseKeywords(value: string) {
    return value.split(",").map((item) => item.trim()).filter(Boolean);
  }

  function flash(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 2600);
  }

  async function resolveUnanswered(id: string) {
    const { error: updateError } = await supabase.from("unanswered_questions").update({ status: "resolved" }).eq("id", id);
    if (updateError) return setError(updateError.message);
    await loadData();
  }

  async function createEntry(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    const { error: insertError } = await supabase.from("qa_entries").insert({
      question: form.question.trim(), answer: form.answer.trim(), keywords: parseKeywords(form.keywords), status: "draft",
    });
    setSaving(false);
    if (insertError) return setError(insertError.message);
    if (sourceUnanswered) await resolveUnanswered(sourceUnanswered.id);
    setForm(emptyForm);
    setShowCreate(false);
    setSourceUnanswered(null);
    flash(sourceUnanswered ? "Draft added from unanswered queue" : "Draft added");
    await loadData();
  }

  async function saveEdit(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    setSaving(true);
    const { error: updateError } = await supabase.from("qa_entries").update({
      question: form.question.trim(), answer: form.answer.trim(), keywords: parseKeywords(form.keywords),
    }).eq("id", editing.id);
    setSaving(false);
    if (updateError) return setError(updateError.message);
    setEditing(null);
    setForm(emptyForm);
    flash("Changes saved");
    await loadData();
  }

  async function updateStatus(entry: QAEntry, status: QAStatus) {
    const { error: updateError } = await supabase.from("qa_entries").update({ status }).eq("id", entry.id);
    if (updateError) return setError(updateError.message);
    flash(status === "approved" ? "Answer approved" : status === "archived" ? "Entry archived" : "Moved to draft");
    await loadData();
  }

  async function deleteEntry(entry: QAEntry) {
    const confirmed = window.confirm(
      `Permanently delete this entry?\n\n"${entry.question}"\n\nThis cannot be undone.`,
    );
    if (!confirmed) return;

    const { error: deleteError } = await supabase.from("qa_entries").delete().eq("id", entry.id);
    if (deleteError) return setError(deleteError.message);
    if (editing?.id === entry.id) closeForm();
    flash("Entry deleted");
    await loadData();
  }

  function openEdit(entry: QAEntry) {
    setEditing(entry);
    setSourceUnanswered(null);
    setForm({ question: entry.question, answer: entry.answer, keywords: entry.keywords.join(", ") });
    setShowCreate(false);
  }

  function openFromUnanswered(item: UnansweredQuestion) {
    setEditing(null);
    setSourceUnanswered(item);
    setForm({ question: item.question, answer: "", keywords: "" });
    setShowCreate(true);
  }

  async function dismissUnanswered(item: UnansweredQuestion) {
    const confirmed = window.confirm(`Remove this from the unanswered queue?\n\n"${item.question}"`);
    if (!confirmed) return;
    await resolveUnanswered(item.id);
    if (sourceUnanswered?.id === item.id) closeForm();
    flash("Removed from unanswered queue");
  }

  function closeForm() {
    setShowCreate(false); setEditing(null); setSourceUnanswered(null); setForm(emptyForm);
  }

  const formOpen = showCreate || Boolean(editing);

  return (
    <main className="admin-main">
      <section className="page-intro admin-intro">
        <div>
          <p className="eyebrow">KNOWLEDGE CONTROL</p>
          <h1>QA administration</h1>
          <p>Curate clear, trusted answers for the questions your team asks.</p>
        </div>
        <div className="page-intro-actions">
          <button className="primary-button" onClick={() => { setShowCreate(true); setEditing(null); setSourceUnanswered(null); setForm(emptyForm); }}>
            <PlusIcon /> Add QA entry
          </button>
          <button className="ghost-button" type="button" onClick={onLogout}>Sign out</button>
        </div>
      </section>

      <section className="stat-grid" aria-label="QA summary">
        <div className="stat-card"><span>All entries</span><strong>{counts.all}</strong><small>Total knowledge</small></div>
        <div className="stat-card"><span>Approved</span><strong>{counts.approved}</strong><small>Ready for answers</small></div>
        <div className="stat-card"><span>Drafts</span><strong>{counts.draft}</strong><small>Awaiting review</small></div>
        <div className="stat-card accent-stat"><span>Unanswered</span><strong>{queueCount}</strong><small>Questions to cover</small></div>
      </section>

      <section className="queue-card">
        <div className="section-heading">
          <div>
            <span>UNANSWERED QUEUE</span>
            <h2>Questions waiting for an answer</h2>
          </div>
          <span className="queue-count">{queueCount} open</span>
        </div>
        {loading ? (
          <div className="empty-state compact-empty"><div className="loader" />Loading unanswered questions…</div>
        ) : unansweredQueue.length === 0 ? (
          <div className="empty-state compact-empty">
            <p>When someone asks a question the bot cannot answer, it will appear here for the compliance team.</p>
          </div>
        ) : (
          <div className="queue-list">
            {unansweredQueue.map((item) => (
              <article className="queue-row" key={item.id}>
                <div className="queue-content">
                  <div className="entry-meta">
                    <span className="status-pill draft">unanswered</span>
                    <span>Asked {item.occurrence_count} {item.occurrence_count === 1 ? "time" : "times"}</span>
                    <span>Last asked {formatDateTime(item.last_asked_at)}</span>
                  </div>
                  <h3>{item.question}</h3>
                </div>
                <div className="entry-actions">
                  <button className="approve-action" onClick={() => openFromUnanswered(item)}>Write answer</button>
                  <button onClick={() => void dismissUnanswered(item)}>Dismiss</button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {formOpen && (
        <section className="editor-card">
          <div className="section-heading"><div><span>{editing ? "EDIT ENTRY" : sourceUnanswered ? "FROM UNANSWERED" : "NEW ENTRY"}</span><h2>{editing ? "Refine this answer" : sourceUnanswered ? "Answer a queued question" : "Add to the knowledge base"}</h2></div><button className="text-button" onClick={closeForm}>Close</button></div>
          <form onSubmit={editing ? saveEdit : createEntry}>
            <label>Question<input required value={form.question} onChange={(e) => setForm({ ...form, question: e.target.value })} placeholder="What might someone ask?" /></label>
            <label>Approved answer<textarea required rows={5} value={form.answer} onChange={(e) => setForm({ ...form, answer: e.target.value })} placeholder="Write a concise, reliable answer…" /></label>
            <label>Keywords <span>(optional, comma separated)</span><input value={form.keywords} onChange={(e) => setForm({ ...form, keywords: e.target.value })} placeholder="leave, payroll, policy" /></label>
            <div className="form-actions"><button type="button" className="ghost-button" onClick={closeForm}>Cancel</button><button disabled={saving} className="primary-button" type="submit">{saving ? "Saving…" : editing ? "Save changes" : "Save as draft"}</button></div>
          </form>
        </section>
      )}

      <section className="library-card">
        <div className="library-toolbar">
          <div className="search-box"><SearchIcon /><input aria-label="Search QA entries" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search questions, answers, or keywords" /></div>
          <div className="filter-tabs" role="group" aria-label="Filter by status">
            {(["all", "approved", "draft", "archived"] as const).map((status) => <button key={status} className={filter === status ? "active" : ""} onClick={() => setFilter(status)}>{status}<span>{counts[status]}</span></button>)}
          </div>
        </div>

        {error && <div className="alert error-alert">{error}</div>}
        {notice && <div className="toast">{notice}</div>}
        {loading ? <div className="empty-state"><div className="loader" />Loading your knowledge base…</div> : filteredEntries.length === 0 ? (
          <div className="empty-state"><span className="empty-icon">Q</span><h3>{entries.length ? "No entries match this view" : "Your knowledge base is ready"}</h3><p>{entries.length ? "Try another search or status filter." : "Add your first question and answer to get started."}</p></div>
        ) : (
          <div className="entry-list">
            {filteredEntries.map((entry) => (
              <article className="entry-row" key={entry.id}>
                <div className="entry-content"><div className="entry-meta"><span className={`status-pill ${entry.status}`}>{entry.status}</span><span>Updated {formatDate(entry.updated_at)}</span></div><h3>{entry.question}</h3><p>{entry.answer}</p>{entry.keywords.length > 0 && <div className="keyword-list">{entry.keywords.map((keyword) => <span key={keyword}>{keyword}</span>)}</div>}</div>
                <div className="entry-actions">
                  <button onClick={() => openEdit(entry)}>Edit</button>
                  {entry.status !== "approved" && <button className="approve-action" onClick={() => void updateStatus(entry, "approved")}>Approve</button>}
                  {entry.status === "approved" && <button onClick={() => void updateStatus(entry, "draft")}>Unapprove</button>}
                  {entry.status !== "archived" && <button onClick={() => void updateStatus(entry, "archived")}>Archive</button>}
                  {entry.status === "archived" && <button onClick={() => void updateStatus(entry, "draft")}>Restore</button>}
                  <button className="delete-action" onClick={() => void deleteEntry(entry)}>Delete</button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
