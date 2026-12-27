import Link from "next/link";
import { ReasoningHeroStage } from "@/features/stageshow/reasoning-hero";
import "./landing.css";

const STEPS = [
  ["01", "Teach", "Short visual step in English, Hinglish, or Hindi."],
  ["02", "Explain back", "Give your verdict plus the rule you used."],
  ["03", "Counterexample", "React Flow adds the edge that breaks a weak rule."],
  ["04", "Transfer", "Test an unseen hierarchy with zero hints."],
  ["05", "Receipt", "See your own words before and after feedback."],
] as const;

const PILLARS = [
  {
    eyebrow: "Understand & Diagnose",
    title: "Right verdict, wrong reason never passes silently.",
    body: "Standard quizzes score a lucky 'Yes' green. ChalkTalk splits identical verdicts by reasoning, flags fragile assumptions, and tracks Assisted vs Independent evidence.",
  },
  {
    eyebrow: "Explain & Explore",
    title: "A flowchart that argues back visually.",
    body: "Powered by deterministic React Flow + dagre layouts — zero overlapping LLM coordinates. Click any node mid-lesson to ask a grounded doubt without losing your progress.",
  },
  {
    eyebrow: "Support & Empower",
    title: "Native-language thinking, English exam terms.",
    body: "Explain your intuition in English, Hinglish, or Hindi. Language fluency or mixed wording is never treated as conceptual weakness.",
  },
] as const;

export function LandingPage() {
  return (
    <div className="lp-shell">
      <header className="lp-nav">
        <Link href="/" className="lp-brand" aria-label="ChalkTalk AI home">
          <span className="lp-mark" aria-hidden="true">
            C
          </span>
          ChalkTalk <span className="lp-ai">AI</span>
        </Link>
        <div className="lp-nav-right">
          <span className="lp-lang-pill">English · Hinglish · हिंदी</span>
          <Link href="/learn" className="lp-nav-link">
            Open classroom
          </Link>
        </div>
      </header>

      <main className="lp-main">
        <section className="lp-hero">
          <div className="lp-copy">
            <p className="lp-eyebrow">ConstructEd 2026 · Beyond the right answer</p>
            <h1 className="lp-headline">
              Two students say &ldquo;Yes.&rdquo; Only one understands why.
            </h1>
            <p className="lp-sub">
              ChalkTalk listens to the reasoning behind your answer, drops a
              visual counterexample onto the same interactive flowchart, and
              never confuses a lucky guess with real understanding.
            </p>
            <div className="lp-ctas">
              <Link
                href="/learn?practice=binary_tree_v1"
                className="lp-btn lp-btn--primary"
              >
                Try Demo — No API Key
              </Link>
              <Link href="/learn" className="lp-btn lp-btn--secondary">
                Ask Your Own Topic
              </Link>
            </div>
            <p className="lp-note">
              Demo mode runs completely keyless with labeled scripted branches.
              Live mode uses configured server-side AI/speech keys.
            </p>
          </div>
          <div className="lp-stage">
            <ReasoningHeroStage />
          </div>
        </section>

        <section className="lp-steps" aria-label="How ChalkTalk works">
          {STEPS.map(([num, title, desc]) => (
            <div key={num} className="lp-step">
              <span className="lp-step-num">{num}</span>
              <strong>{title}</strong>
              <p>{desc}</p>
            </div>
          ))}
        </section>

        <section className="lp-pillars" aria-label="ConstructEd themes">
          {PILLARS.map((item) => (
            <article key={item.eyebrow} className="lp-pillar">
              <span className="lp-pillar-eyebrow">{item.eyebrow}</span>
              <h2>{item.title}</h2>
              <p>{item.body}</p>
            </article>
          ))}
        </section>
      </main>

      <footer className="lp-footer">
        <span>
          Session-only prototype · no accounts, no persistent learner profile,
          no invented mastery scores.
        </span>
        <Link href="/learn?practice=binary_tree_v1" className="lp-footer-link">
          Launch Binary Tree Reasoning Check
        </Link>
      </footer>
    </div>
  );
}
