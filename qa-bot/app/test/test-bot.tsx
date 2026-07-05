"use client";

import { FormEvent, useRef, useState } from "react";

type BotResponse = { answered: boolean; answer: string | null; matchedQuestion?: string; confidence: number; message?: string; error?: string };

function SendIcon() {
  return <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="m3 3 14 7-14 7 2-7-2-7Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"/><path d="M5 10h12" stroke="currentColor" strokeWidth="1.6"/></svg>;
}

export function TestBot() {
  const [question, setQuestion] = useState("");
  const [response, setResponse] = useState<BotResponse | null>(null);
  const [lastQuestion, setLastQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  async function ask(event: FormEvent) {
    event.preventDefault();
    const value = question.trim();
    if (!value) return;
    setLoading(true); setResponse(null); setLastQuestion(value);
    try {
      const result = await fetch("/api/qa/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: value }) });
      const data = await result.json() as BotResponse;
      setResponse(data);
      if (result.ok) setQuestion("");
    } catch {
      setResponse({ answered: false, answer: null, confidence: 0, error: "Could not reach the QA service. Please try again." });
    } finally { setLoading(false); }
  }

  function selectPrompt(prompt: string) {
    setQuestion(prompt); setResponse(null); window.setTimeout(() => inputRef.current?.focus(), 0);
  }

  return (
    <main className="test-main">
      <section className="bot-hero">
        <div className="bot-orb"><span>Q</span></div>
        <p className="eyebrow">ANSWER PREVIEW</p>
        <h1>Ask the QA Bot</h1>
        <p>Test a real question against your approved knowledge base.</p>
      </section>

      <section className="bot-panel">
        <form className="ask-form" onSubmit={ask}>
          <label htmlFor="question">Your question</label>
          <div className="question-input">
            <textarea id="question" ref={inputRef} rows={2} maxLength={500} value={question} onChange={(e) => setQuestion(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} placeholder="e.g. How do I request annual leave?" />
            <button aria-label="Ask question" disabled={loading || !question.trim()}><SendIcon /></button>
          </div>
          <div className="input-hint"><span>Enter to send · Shift + Enter for a new line</span><span>{question.length}/500</span></div>
        </form>

        {loading && <div className="answer-card loading-answer"><div className="thinking-dots"><span/><span/><span/></div><p>Checking approved answers…</p></div>}
        {response && !loading && (
          <div className={`answer-card ${response.answered ? "answered" : "unanswered"}`}>
            <div className="answer-label"><span className="answer-symbol">{response.answered ? "✓" : "?"}</span><span>{response.answered ? "APPROVED ANSWER" : "NO APPROVED MATCH"}</span>{response.answered && <small>{Math.round(response.confidence * 100)}% match</small>}</div>
            <p className="asked-question">“{lastQuestion}”</p>
            {response.error ? <p className="answer-error">{response.error}</p> : response.answered ? <><div className="answer-text">{response.answer}</div><p className="matched-source">Matched: {response.matchedQuestion}</p></> : <div className="answer-text muted-answer">{response.message}</div>}
          </div>
        )}

        {!response && !loading && <div className="suggestion-block"><span>TRY AN EXAMPLE</span><div>{["How do I request annual leave?", "When is payday?", "Where can I find our policies?"].map((prompt) => <button key={prompt} onClick={() => selectPrompt(prompt)}>{prompt}</button>)}</div></div>}
      </section>
      <p className="test-note"><span className="pulse-dot" /> Only approved QA entries can be returned as answers</p>
    </main>
  );
}
