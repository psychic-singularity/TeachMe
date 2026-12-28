import { ClassroomIcon } from "../classroom-icon";
import Link from "next/link";
import { ReasoningHeroStage } from "@/features/stageshow/reasoning-hero";
import "./landing.css";

const STEPS = [
  ["01", "Teach", "Start with a diagram."],
  ["02", "Explain back", "Share the rule you used."],
  ["03", "Counterexample", "See where the rule breaks."],
  ["04", "Transfer", "Try a fresh example."],
  ["05", "Receipt", "Compare your explanations."],
] as const;

const PILLARS = [
  {
    eyebrow: "Understand & Diagnose",
    title: "A correct answer can hide a shaky rule.",
    body: "See separate feedback on your answer and your reasoning. A learning receipt records the help you used along the way.",
  },
  {
    eyebrow: "Explain & Explore",
    title: "Change the diagram. Test your rule.",
    body: "Add a branch and see what changes. Select a node to ask a question, then return to the same challenge.",
  },
  {
    eyebrow: "Support & Empower",
    title: "Explain it in your own words.",
    body: "Speak or type in English, Hinglish or Hindi. Switch languages when a concept is easier to explain another way.",
  },
] as const;

export function LandingPage() {
  return (
    <div className="lp-shell">
      <header className="lp-nav">
        <Link href="/" className="lp-brand" aria-label="TeachMe home">
          <span className="lp-mark" aria-hidden="true">
            <ClassroomIcon name="book" size={21} />
          </span>
          TeachMe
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
              Two students say &ldquo;Yes.&rdquo; Only one understands <em>why.</em>
            </h1>
            <p className="lp-sub">
              Can you spot the difference? Compare two explanations, test
              them on a diagram, and see which rule holds up.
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
              Try a guided lesson without signing in. The classroom shows when AI is live.
            </p>
          </div>
          <div className="lp-stage">
            <ReasoningHeroStage />
          </div>
        </section>

        <section className="lp-steps" aria-label="How TeachMe works">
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
          Your work stays in this session. No account required.
        </span>
        <Link href="/learn?practice=binary_tree_v1" className="lp-footer-link">
          Launch Binary Tree Reasoning Check
        </Link>
      </footer>
    </div>
  );
}
