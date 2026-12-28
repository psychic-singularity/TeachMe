"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useStore } from "zustand";
import { z } from "zod";
import { FlowchartBoard } from "@/features/board/flowchart-board";
import {
  flowchartSpecSchema,
  type FlowchartSpec,
} from "@/features/board/flowchart-schema";
import { BackendStatus } from "@/components/backend-status";
import { VoiceInput } from "@/features/voice/voice-input";
import { TeachingAudio } from "@/features/voice/teaching-audio";
import { PlaybackMetrics } from "@/features/voice/metrics-view";
import { createSessionStore } from "./store";
import { PracticePanel } from "./practice-panel";
import { DiagnosticLogPanel } from "./diagnostic-log-panel";
import {
  CALIBRATION_META,
  classifyCalibration,
  fromPracticeAttempt,
  fromTopicQuizEval,
  type DiagnosticLogEntry,
} from "./diagnostic-log";
import { FactorialLab, PredictionLab, experimentSchema } from "./topic-lab";
import { TraceableBoard } from "./traceable-board";
import { BranchExperiment } from "./branch-experiment";
import type { Preferences } from "./schema";
import type { PracticeConfidence } from "./practice-schema";
import { ClassroomIcon } from "../classroom-icon";
import { ChatMath } from "./chat-math";
import "./learn-workspace.css";

export type LearnView = "chat" | "whiteboard" | "quiz";

type ChatEntry = {
  id: string;
  role: "user" | "assistant";
  text: string;
  topicHint?: string;
  mode?: "fixture" | "live";
  provider?: string;
};

type NodeFocusContext = {
  nodeId: string;
  label: string;
  topic: string;
  flowchart: FlowchartSpec;
  currentConcept?: string;
  fromQuiz: boolean;
};

const derivedNodeContextSchema = z.object({
  topic: z.string(),
  selectedNode: z.string(),
  selectedNodeLabel: z.string(),
  parent: z.string().nullable(),
  directChildren: z.array(z.string()),
  currentConcept: z.string(),
});

const quickChatResponseSchema = z.object({
  reply: z.string(),
  mode: z.enum(["fixture", "live"]),
  provider: z.string(),
  diagramContext: derivedNodeContextSchema.nullable().optional(),
  transferAssistedMarked: z.boolean().optional(),
});

const quickFlowchartResponseSchema = z.object({
  flowchart: flowchartSpecSchema,
  mode: z.enum(["fixture", "live","algorithm"]),
  provider: z.string(),
});

const topicQuizOptionSchema = z.object({
  id: z.enum(["student_1", "student_2"]),
  studentLabel: z.string(),
  verdict: z.string(),
  explanation: z.string(),
});

const topicQuizResponseSchema = z.object({
  builtIn:z.boolean(),
  experiment:experimentSchema,
  quizId: z.string(),
  topic: z.string(),
  prompt: z.string(),
  spotTheFlawQuestion: z.string(),
  options: z.array(topicQuizOptionSchema).length(2),
  flowchart: flowchartSpecSchema.nullable().optional(),
  supportedExamples: z.array(z.string()).default([]),
  mode: z.enum(["fixture", "live"]),
  provider: z.string(),
});

const topicQuizEvalResponseSchema = z.object({
  quizId: z.string(),
  topic: z.string(),
  quote: z.string(),
  verdict: z.enum(["correct", "incorrect", "unclear"]),
  reasoning: z.enum(["supported", "contradicted", "missing", "unclear"]),
  confidence: z.enum(["guessing", "sure", "certain"]).nullable().optional(),
  feedback: z.string(),
  misconceptionNote: z.string().nullable().optional(),
  outcomeLabel: z.string(),
  nextStep: z.string(),
  source: z.enum(["scripted_rubric", "model_hypothesis"]),
});

type TopicQuiz = z.infer<typeof topicQuizResponseSchema>;
type TopicQuizEval = z.infer<typeof topicQuizEvalResponseSchema>;

const DEFAULT_PREFS: Preferences = {
  language: "en",
  pace: "normal",
  captionsEnabled: true,
};

const CHAT_SUGGESTIONS = [
  "Explain classification of living beings scientifically",
  "Explain binary tree simply",
  "How does binary search halve the search space?",
] as const;

export function LearnWorkspace({
  initialView = "chat",
  initialPractice,
}: {
  initialView?: LearnView;
  initialPractice?: "binary_tree_v1";
}) {
  const [store] = useState(createSessionStore);
  const state = useStore(store);

  const [view, setView] = useState<LearnView>(initialView);
  const [menuOpen, setMenuOpen] = useState(false);
  const [preferences, setPreferences] = useState<Preferences>(DEFAULT_PREFS);
  const [speakAutomatically, setSpeakAutomatically] = useState(false);

  // Shared plain-text Chat state (decoupled from legacy visualActions)
  const [chatMessages, setChatMessages] = useState<ChatEntry[]>([]);
  const [chatDraft, setChatDraft] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [chatMode, setChatMode] = useState<"fixture" | "live" | null>(null);

  // Shared Flowchart Whiteboard state
  const [boardFlowchart, setBoardFlowchart] = useState<FlowchartSpec | null>(
    null,
  );
  const [boardTopic, setBoardTopic] = useState("");
  const [boardAlgorithm,setBoardAlgorithm]=useState(false);
  const [boardSubject,setBoardSubject]=useState("");
  const [boardBusy, setBoardBusy] = useState(false);
  const [boardError, setBoardError] = useState<string | null>(null);
  const [nodeFocus, setNodeFocus] = useState<NodeFocusContext | null>(null);

  // Quiz (Reasoning Check) input state — supports BOTH active-topic quizzes and binary_tree_v1 demo
  const [quizAnswer, setQuizAnswer] = useState("");
  const [confidence, setConfidence] = useState<PracticeConfidence | null>(null);
  const [quizMode, setQuizMode] = useState<"none" | "topic" | "binary_tree">(
    initialPractice ? "binary_tree" : "none",
  );
  const [activeTopic, setActiveTopic] = useState<string>("");
  const [quizTopicDraft, setQuizTopicDraft] = useState<string>("");
  const [topicQuiz, setTopicQuiz] = useState<TopicQuiz | null>(null);
  const [initialGrade,setInitialGrade]=useState<TopicQuizEval|null>(null);
  const [topicQuizEval, setTopicQuizEval] = useState<TopicQuizEval | null>(null);
  const [topicQuizBusy, setTopicQuizBusy] = useState(false);
  const [topicQuizError, setTopicQuizError] = useState<string | null>(null);
  const [topicQuizLog, setTopicQuizLog] = useState<DiagnosticLogEntry[]>([]);
  const autoLaunched = useRef(false);
  const quizEpoch = useRef(0);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const practice = state.session?.practice ?? null;
  const diagnosticEntries = useMemo(
    () => [
      ...topicQuizLog,
      ...(practice?.attempts ?? []).map(fromPracticeAttempt),
    ],
    [topicQuizLog, practice?.attempts],
  );
  const lastMessage = state.session?.messages.at(-1);
  // Strip the delivered check in its original language, even after a language switch.
  const tutorFeedback =
    lastMessage?.role === "tutor" && practice
      ? lastMessage.text.replace(lastMessage.check ?? practice.promptText ?? "", "").trim()
      : "";
  const activeStep =
    practice?.phase === "completed" || practice?.phase === "skipped"
      ? 3
      : practice?.phase === "awaiting_transfer"
        ? 2
        : practice?.phase === "awaiting_recheck"
          ? 1
          : 0;
  const activeLanguage = state.session?.language ?? preferences.language;
  const pendingCheck = state.session?.pendingCheckId ?? null;
  const quizLocked = state.busy || !!state.retry;
  const waiting = !!state.session?.activeTurnId;
  const nextSeg = state.turn?.segments.find(
    (seg) => seg.index === state.turn!.acknowledgedIndex + 1,
  );
  const displayedFlowchart = boardFlowchart ?? practice?.flowchart ?? null;

  useEffect(() => {
    if (!initialPractice || autoLaunched.current) return;
    autoLaunched.current = true;
    void store.getState().start(DEFAULT_PREFS, initialPractice);
  }, [initialPractice, store]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages.length, chatBusy]);

  const switchLanguage = (language: Preferences["language"]) => {
    const nextPrefs = { ...preferences, language };
    setPreferences(nextPrefs);
    if (
      state.session &&
      !state.session.activeTurnId &&
      !state.busy &&
      !state.retry
    ) {
      void state.preferences(nextPrefs);
    }
  };

  async function generateTopicQuiz(topicInput: string, context = "") {
    const cleanTopic = topicInput.trim();
    if (!cleanTopic || topicQuizBusy) return;
    setTopicQuizError(null);
    setTopicQuiz(null);setInitialGrade(null);
    setTopicQuizEval(null);
    setQuizAnswer("");
    setConfidence(null);
    setQuizMode("topic");
    setActiveTopic(cleanTopic);
    setQuizTopicDraft(cleanTopic);
    setTopicQuizBusy(true);
    setView("quiz");
    setMenuOpen(false);
    const epoch = ++quizEpoch.current;
    try {
      const response = await fetch("/api/v1/quiz", {
        method: "POST",
        signal: AbortSignal.timeout(55000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: cleanTopic,
          context: context.slice(0, 1500),
          language: activeLanguage,
          ...(boardFlowchart &&
          boardSubject.trim().toLowerCase() === cleanTopic.toLowerCase()
            ? { flowchart: boardFlowchart }
            : {}),
        }),
      });
      const payload = await response.json().catch(() => null);
      if (epoch !== quizEpoch.current) return;
      if (!response.ok) {
        throw new Error(
          payload?.error?.message ?? `Quiz request failed (${response.status}).`,
        );
      }
      const parsed = topicQuizResponseSchema.parse(payload);
      setTopicQuiz(parsed);
      if (!parsed.builtIn) {setChatMode(parsed.mode);}
    } catch (err) {
      if (epoch !== quizEpoch.current) return;
      setTopicQuizError(
        err instanceof Error ? err.message : "Could not generate quiz.",
      );
    } finally {
      if (epoch === quizEpoch.current) setTopicQuizBusy(false);
    }
  }

  async function submitTopicQuizAnswer(answer: string) {
    if (!topicQuiz || !answer.trim() || topicQuizBusy) return;
    setTopicQuizError(null);
    setTopicQuizBusy(true);
    const epoch = ++quizEpoch.current;
    try {
      const response = await fetch("/api/v1/quiz/evaluate", {
        method: "POST",
        signal: AbortSignal.timeout(55000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quizId: topicQuiz.quizId,
          answer: answer.trim(),
          language: activeLanguage,
          ...(confidence ? { confidence } : {}),
        }),
      });
      const payload = await response.json().catch(() => null);
      if (epoch !== quizEpoch.current) return;
      if (!response.ok) {
        throw new Error(
          payload?.error?.message ??
            `Evaluation request failed (${response.status}).`,
        );
      }
      const parsed = topicQuizEvalResponseSchema.parse(payload);
      if(parsed.quizId!==topicQuiz.quizId) throw new Error("This grade belongs to another quiz.");
      setTopicQuizEval(parsed);
      setTopicQuizLog((prev) => [
        ...prev,
        fromTopicQuizEval(parsed, Boolean(initialGrade), crypto.randomUUID()),
      ]);
      setQuizAnswer("");
      setConfidence(null);
    } catch (err) {
      if (epoch !== quizEpoch.current) return;
      setTopicQuizError(
        err instanceof Error ? err.message : "Could not evaluate answer.",
      );
    } finally {
      if (epoch === quizEpoch.current) setTopicQuizBusy(false);
    }
  }

  const go = (target: LearnView) => {
    setView(target);
    setMenuOpen(false);
    if (target === "quiz") {
      // A side question can change activeTopic. Keep the pending check and its evidence.
      if (quizMode === "binary_tree" && practice) return;
      if (activeTopic && (!topicQuiz || topicQuiz.topic !== activeTopic)) {
        const lastAssistant = [...chatMessages]
          .reverse()
          .find((m) => m.role === "assistant");
        void generateTopicQuiz(activeTopic, lastAssistant?.text ?? "");
      } else if (
        !activeTopic &&
        quizMode === "binary_tree" &&
        !state.session?.practice &&
        !quizLocked
      ) {
        void store.getState().start(preferences, "binary_tree_v1");
      }
    }
  };

  async function sendChat(text: string) {
    const trimmed = text.trim();
    if (!trimmed || chatBusy) return;
    setChatError(null);
    const userEntry: ChatEntry = {
      id: crypto.randomUUID(),
      role: "user",
      text: trimmed,
    };
    const history = chatMessages.slice(-10).map((m) => {
      // ChatTurn accepts 2,000 characters. Preserve the setup and final result
      // of a long derivation without shortening the visible conversation.
      const chars = Array.from(m.text);
      const text = chars.length > 2000
        ? chars.slice(0, 980).join("") + "\n…\n" + chars.slice(-980).join("")
        : m.text;
      return { role: m.role, text };
    });
    setChatMessages((prev) => [...prev, userEntry]);
    setChatDraft("");
    setChatBusy(true);
    if (!nodeFocus) {
      setActiveTopic(trimmed.slice(0, 140));
      setQuizTopicDraft(trimmed.slice(0, 140));
    }
    try {
      const requestBody: Record<string, unknown> = {
        message: trimmed,
        language: activeLanguage,
        history,
      };
      if (!nodeFocus && quizMode === "binary_tree" && practice?.phase === "awaiting_transfer") {
        requestBody.sessionId = state.session?.id;
      }
      if (nodeFocus) {
        if (nodeFocus.fromQuiz && state.session?.id) {
          requestBody.sessionId = state.session.id;
        }
        requestBody.diagramContext = {
          topic: nodeFocus.topic,
          selectedNodeId: nodeFocus.nodeId,
          flowchart: nodeFocus.flowchart,
          ...(nodeFocus.currentConcept
            ? { currentConcept: nodeFocus.currentConcept }
            : {}),
        };
      }
      const response = await fetch("/api/v1/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          payload?.error?.message ?? `Chat request failed (${response.status}).`,
        );
      }
      const parsed = quickChatResponseSchema.parse(payload);
      setChatMode(parsed.mode);
      setChatMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          text: parsed.reply,
          topicHint: (parsed.diagramContext?.topic ?? trimmed).slice(0, 140),
          mode: parsed.mode,
          provider: parsed.provider,
        },
      ]);
    } catch (err) {
      setChatError(
        err instanceof Error ? err.message : "Could not reach tutor.",
      );
    } finally {
      setChatBusy(false);
    }
  }

  async function visualizeOnWhiteboard(topic: string, context = "") {
    const cleanTopic = topic.trim();
    if (!cleanTopic || boardBusy) return;
    setBoardError(null);
    setBoardTopic(cleanTopic);
    setBoardBusy(true);
    setView("whiteboard");
    setMenuOpen(false);
    try {
      const response = await fetch("/api/v1/flowchart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: cleanTopic,
          context: context.slice(0, 1500),
          language: activeLanguage,
        }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          payload?.error?.message ??
            `Flowchart request failed (${response.status}).`,
        );
      }
      const parsed = quickFlowchartResponseSchema.parse(payload);
      setBoardFlowchart(parsed.flowchart);
      setBoardSubject(cleanTopic);
      setBoardAlgorithm(parsed.mode==="algorithm");
      setBoardTopic(cleanTopic);
      setActiveTopic(cleanTopic);
      setQuizTopicDraft(cleanTopic);
      setNodeFocus(null);
      if(parsed.mode!=="algorithm"){setChatMode(parsed.mode);}
    } catch (err) {
      setBoardError(
        err instanceof Error ? err.message : "Could not generate flowchart.",
      );
    } finally {
      setBoardBusy(false);
    }
  }

  const handleNodeClick = (
    node: { id: string; label: string },
    source: "whiteboard" | "topic_quiz" | "quiz",
  ) => {
    const activeChart =
      source === "quiz"
        ? (practice?.flowchart ?? null)
        : source === "topic_quiz"
          ? (topicQuiz?.flowchart ?? null)
          : displayedFlowchart;
    if (activeChart) {
      const isQuiz = source === "quiz" && practice !== null;
      const isTopicQuiz = source === "topic_quiz" && topicQuiz !== null;
      setNodeFocus({
        nodeId: node.id,
        label: node.label,
        topic: isQuiz
          ? "Binary trees"
          : isTopicQuiz
            ? topicQuiz.topic
            : boardSubject || state.session?.lesson?.topic || "Active diagram",
        flowchart: activeChart,
        currentConcept: isQuiz
          ? practice.phase === "awaiting_transfer"
            ? "Maximum two children (transfer challenge)"
            : "Maximum two children"
          : undefined,
        fromQuiz: isQuiz,
      });
    }
    if (source === "quiz" && node.id === "B") {
      setChatDraft("Why is B still valid?");
    } else {
      setChatDraft(`Explain node "${node.label}" — why is it here?`);
    }
    setView("chat");
  };

  const quizBadge =
    quizMode === "topic" && topicQuiz
      ? topicQuizEval
        ? "Done"
        : "Active"
      : quizMode === "binary_tree" && practice
        ? practice.phase === "completed"
          ? "Done"
          : practice.phase === "skipped"
            ? "Skipped"
            : practice.attempts.length > 0
              ? `${practice.attempts.length} tried`
              : "Demo"
        : activeTopic
          ? "Ready"
          : "Pick topic";

  // Keep fixture/built-in labels visible so demo output is never mistaken for live
  // generation, while omitting live provider branding (e.g. "Live · FreeAI").
  const modeBadge =
    view === "quiz" && quizMode === "binary_tree"
      ? state.session?.mode === "fixture"
        ? "Guided demo"
        : null
      : view === "whiteboard" && boardAlgorithm
        ? "Built-in algorithm"
        : view === "quiz" && quizMode === "topic" && topicQuiz?.builtIn
          ? topicQuiz.mode === "fixture"
            ? "Built-in · Demo"
            : null
          : chatMode === "fixture" || state.session?.mode === "fixture"
            ? "Demo"
            : null;

  return (
    <div className="lw-shell">
      <header className="lw-topbar">
        <div className="lw-top-left">
          <button
            type="button"
            className="lw-hamburger"
            aria-label="Open navigation menu"
            aria-expanded={menuOpen}
            aria-controls="lw-drawer"
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span aria-hidden="true" />
            <span aria-hidden="true" />
            <span aria-hidden="true" />
          </button>
          <Link href="/" className="lw-brand" aria-label="TeachMe home">
            <span className="lw-mark" aria-hidden="true">
              <ClassroomIcon name="book" size={19} />
            </span>
            TeachMe
          </Link>
        </div>

        <nav aria-hidden={menuOpen} inert={menuOpen} className="lw-tools" aria-label="Learning tools">
          {(["chat", "whiteboard", "quiz"] as const).map((tool) => (
            <button key={tool} type="button"
              aria-current={view === tool ? "page" : undefined}
              onClick={() => { if (view !== tool) go(tool); }}
            >
              <ClassroomIcon name={tool} />
              {tool === "chat" ? "Chat" : tool === "whiteboard" ? "Whiteboard" : "Quiz"}
            </button>
          ))}
          {modeBadge && (
            <span className="lw-mode-badge" data-active-view={view}>{modeBadge}</span>
          )}
        </nav>

        <div
          className="lang-toggle"
          role="group"
          aria-label="Explanation language"
        >
          {(
            [
              ["en", "English"],
              ["hinglish", "Hinglish"],
              ["hi", "हिंदी"],
            ] as const
          ).map(([code, label]) => (
            <button
              key={code}
              type="button"
              data-active={activeLanguage === code ? "true" : undefined}
              disabled={waiting || quizLocked}
              onClick={() => switchLanguage(code)}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {menuOpen && (
        <div
          className="lw-backdrop"
          aria-hidden="true"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <nav
        id="lw-drawer"
        aria-hidden={!menuOpen}
        inert={!menuOpen}
        className={`lw-drawer ${menuOpen ? "lw-drawer--open" : ""}`}
        aria-label="Workspace navigation"
      >
        <div className="lw-drawer-head">
          <strong>Workspace</strong>
          <button
            type="button"
            className="lw-drawer-close"
            aria-label="Close navigation menu"
            onClick={() => setMenuOpen(false)}
          >
            ✕
          </button>
        </div>

        <div className="lw-nav-list">
          <button
            type="button"
            className={`lw-nav-item ${view === "chat" ? "lw-nav-item--active" : ""}`}
            onClick={() => go("chat")}
          >
            <span>Chat</span>
            <span className="lw-nav-meta">Default</span>
          </button>
          <button
            type="button"
            className={`lw-nav-item ${view === "whiteboard" ? "lw-nav-item--active" : ""}`}
            onClick={() => go("whiteboard")}
          >
            <span>Whiteboard</span>
            <span className="lw-nav-meta">
              {displayedFlowchart
                ? `${displayedFlowchart.nodes.length} nodes`
                : "Empty"}
            </span>
          </button>
          <button
            type="button"
            className={`lw-nav-item ${view === "quiz" ? "lw-nav-item--active" : ""}`}
            onClick={() => go("quiz")}
          >
            <span>Quiz</span>
            <span className="lw-nav-meta">{quizBadge}</span>
          </button>
        </div>

        <div className="lw-drawer-divider" />

        <details className="lw-drawer-settings">
          <summary>Settings &amp; Audio</summary>
          <div className="lw-settings-body">
            <div className="lw-settings-card">
              <BackendStatus />
            </div>
            <div className="lw-settings-card">
              <label className="lw-setting-row">
                Pace
                <select
                  value={preferences.pace}
                  disabled={waiting || quizLocked}
                  onChange={(e) =>
                    setPreferences({
                      ...preferences,
                      pace: e.target.value as Preferences["pace"],
                    })
                  }
                >
                  <option value="slow">Slow</option>
                  <option value="normal">Normal</option>
                  <option value="fast">Fast</option>
                </select>
              </label>
              <label className="lw-setting-check">
                <input
                  type="checkbox"
                  checked={speakAutomatically}
                  onChange={(e) => setSpeakAutomatically(e.target.checked)}
                />
                Auto-speak tutor audio
              </label>
            </div>
            <details className="lw-sub-disclosure">
              <summary>Audio playback</summary>
              <div className="lw-audio-stack">
                <TeachingAudio
                  key={`${state.session?.id ?? "none"}:${state.turn?.turnId ?? "none"}`}
                  store={store}
                  autoStart={speakAutomatically}
                />
              </div>
            </details>
            <details className="lw-sub-disclosure">
              <summary>Diagnostics &amp; timing</summary>
              <div className="lw-metrics-wrap">
                <PlaybackMetrics metrics={state.metrics} />
              </div>
            </details>
            <button
              type="button"
              className="lw-reset-btn"
              onClick={() => {
                quizEpoch.current++;
                setTopicQuizBusy(false);
                setChatMessages([]);
                setBoardFlowchart(null);setBoardAlgorithm(false);setBoardSubject("");
                setBoardTopic("");
                setNodeFocus(null);
                setActiveTopic("");
                setQuizTopicDraft("");
                setTopicQuiz(null);setInitialGrade(null);
                setTopicQuizEval(null);
                setTopicQuizError(null);
                setTopicQuizLog([]);
                setQuizMode("none");
                setChatError(null);
                setBoardError(null);
                setQuizAnswer("");
                setConfidence(null);
                setMenuOpen(false);
              }}
            >
              Start fresh session
            </button>
            <Link href="/sync-demo" className="lw-sync-link">
              Open sync demo →
            </Link>
          </div>
        </details>
      </nav>

      <main className="lw-main">
        {view === "chat" && (
          <section className="lw-chat" aria-label="Chat with tutor">
            <div className="lw-chat-scroll">
              {chatMessages.length === 0 ? (
                <div className="lw-chat-empty">
                  <div className="lw-symbol"><ClassroomIcon name="chat" size={34} /></div>
                  <h1>What are you curious about?</h1>
                  <p>Ask out loud or type a question. Turn the answer into a diagram
                    or test your reasoning with a quiz.</p>
                  <div className="lw-chip-row">
                    {CHAT_SUGGESTIONS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        className="lw-chip"
                        onClick={() => void sendChat(prompt)}
                      >
                        {prompt}
                      </button>
                    ))}
                    <button
                      type="button"
                      className="lw-chip lw-chip--accent"
                      onClick={() => go("quiz")}
                    >
                      Test my understanding → Quiz
                    </button>
                  </div>
                </div>
              ) : (
                <div className="lw-thread">
                  {chatMessages.map((entry) => (
                    <article
                      key={entry.id}
                      className={`lw-msg lw-msg--${entry.role}`}
                      data-role={entry.role}
                    >
                      <span className="lw-msg-role">
                        {entry.role === "user" ? "You" : "TeachMe"}
                      </span>
                      <p className="lw-msg-text">
                        {entry.role === "assistant"
                          ? <ChatMath text={entry.text} />
                          : entry.text}
                      </p>
                      {entry.role === "assistant" && (
                        <div className="lw-msg-actions">
                          <button
                            type="button"
                            className="lw-action-btn"
                            disabled={boardBusy}
                            onClick={() =>
                              void visualizeOnWhiteboard(
                                entry.topicHint ?? entry.text.slice(0, 80),
                                entry.text,
                              )
                            }
                          >
                            Visualize on Whiteboard →
                          </button>
                          <button
                            type="button"
                            className="lw-action-btn"
                            onClick={() =>
                              void generateTopicQuiz(
                                entry.topicHint ?? activeTopic ?? entry.text.slice(0, 80),
                                entry.text,
                              )
                            }
                          >
                            Quiz on this →
                          </button>
                        </div>
                      )}
                    </article>
                  ))}
                  {chatBusy && (
                    <div className="lw-msg lw-msg--assistant lw-msg--thinking">
                      <span className="lw-msg-role">TeachMe</span>
                      <p className="lw-msg-text">Thinking…</p>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>
              )}
              {chatError && (
                <p role="alert" className="lw-error">
                  {chatError}
                </p>
              )}
            </div>

            <div className="lw-composer">
              {nodeFocus && (
                <div
                  className={`lw-context-pill ${
                    nodeFocus.fromQuiz && practice?.phase === "awaiting_transfer"
                      ? "lw-context-pill--warn"
                      : ""
                  }`}
                  aria-label="Attached diagram context"
                >
                  <span>
                    Focused on <strong>{nodeFocus.label}</strong> · graph
                    context attached
                    {nodeFocus.fromQuiz &&
                      practice?.phase === "awaiting_transfer" &&
                      " (marks transfer Assisted)"}
                  </span>
                  <button
                    type="button"
                    aria-label="Clear diagram context"
                    onClick={() => setNodeFocus(null)}
                  >
                    ✕
                  </button>
                </div>
              )}
              <form
                className="lw-composer-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendChat(chatDraft);
                }}
              >
                <input
                  type="text"
                  aria-label="Ask a doubt"
                  placeholder="Ask a question…"
                  value={chatDraft}
                  maxLength={2000}
                  onChange={(e) => setChatDraft(e.target.value)}
                />
                <button
                  type="submit"
                  className="lw-send-btn"
                  disabled={chatBusy || !chatDraft.trim()}
                >
                  Send
                </button>
              </form>
              <div className="lw-composer-foot">
                <VoiceInput
                  key={`voice:${activeLanguage}`}
                  language={activeLanguage}
                  disabled={chatBusy}
                  onTranscript={(text) => setChatDraft(text)}
                  metrics={state.metrics}
                  onCaptureStart={async () => false}
                  onCaptureEnd={() => {}}
                  onCapturedQuestion={async () => {}}
                />
                <button
                  type="button"
                  className="lw-ghost-btn"
                  onClick={() => go("whiteboard")}
                >
                  Open Whiteboard
                </button>
              </div>
            </div>
          </section>
        )}

        {view === "whiteboard" && (
          <section className="lw-whiteboard" aria-label="Interactive whiteboard">
            <form
              className="lw-wb-bar"
              onSubmit={(e) => {
                e.preventDefault();
                void visualizeOnWhiteboard(boardTopic);
              }}
            >
              <input
                type="text"
                aria-label="Flowchart topic"
                placeholder="What would you like to map out?"
                value={boardTopic}
                maxLength={200}
                onChange={(e) => setBoardTopic(e.target.value)}
              />
              <button
                type="submit"
                className="lw-send-btn"
                disabled={boardBusy || !boardTopic.trim()}
              >
                {boardBusy ? "Drawing…" : "Generate flowchart"}
              </button>
            </form>
            {boardError && (
              <div role="alert" className="lw-error">
                {boardError}
                <button type="button" className="lw-ghost-btn" disabled={topicQuizBusy || !boardTopic.trim()} onClick={()=>void generateTopicQuiz(boardTopic)}>Try a reasoning experiment</button>
              </div>
            )}
            {!boardError && !boardBusy && boardAlgorithm && <FactorialLab/>}
            {!boardError && !boardBusy && boardFlowchart && boardSubject && <div className="lw-chip-row">
              <button type="button" className="lw-chip lw-chip--accent"
                disabled={topicQuizBusy||boardBusy}
                onClick={()=>{if(topicQuiz?.topic===boardSubject){setQuizMode("topic");setView("quiz");}else void generateTopicQuiz(boardSubject);}}>
                Experiment &amp; check my reasoning →
              </button>
            </div>}
            <div className="lw-wb-canvas">
              {boardBusy ? <div className="lw-wb-empty lw-loading" role="status">Drawing your diagram…</div> : boardError ? null : displayedFlowchart ? (
                <TraceableBoard
                  key={JSON.stringify(displayedFlowchart)}
                  spec={displayedFlowchart}
                  onNodeSelect={(node) => handleNodeClick(node, "whiteboard")}
                />
              ) : (
                <div className="lw-wb-empty">
                  <div className="lw-symbol"><ClassroomIcon name="whiteboard" size={34} /></div>
                  <h2>See how the pieces connect</h2>
                  <p>Enter a topic above or choose an example. Select any step in
                    your diagram to ask about it.</p>
                  <div className="lw-chip-row">
                    {[
                      "Classification of living beings",
                      "Binary tree",
                      "How HTTP requests work",
                    ].map((topic) => (
                      <button
                        key={topic}
                        type="button"
                        className="lw-chip"
                        onClick={() => void visualizeOnWhiteboard(topic)}
                      >
                        {topic}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {view === "quiz" && (
          <section className="lw-quiz" aria-label="Reasoning Check quiz">
            {quizMode !== "none" && <div className="lw-quiz-head">
              <div>
                <span className="receipt-eyebrow">REASONING CHECK</span>
                <h1>
                  {quizMode === "topic" && topicQuiz
                    ? topicQuiz.topic
                    : quizMode === "binary_tree"
                      ? "Binary Tree Reasoning Check"
                      : "Build beyond the right answer."}
                </h1>
              </div>
              <div className="lw-quiz-head-actions">
                {quizMode === "topic" && topicQuiz?.flowchart && (
                  <button
                    type="button"
                    className="lw-ghost-btn"
                    onClick={() => {
                      setBoardFlowchart(topicQuiz.flowchart ?? null);setBoardAlgorithm(topicQuiz.provider==="factorial");setBoardSubject(topicQuiz.topic);
                      setBoardTopic(topicQuiz.topic);
                      setView("whiteboard");
                    }}
                  >
                    Open on Whiteboard →
                  </button>
                )}
                {quizMode === "binary_tree" && practice?.flowchart && (
                  <button
                    type="button"
                    className="lw-ghost-btn"
                    onClick={() => {
                      setBoardFlowchart(practice.flowchart);setBoardAlgorithm(false);setBoardSubject("");
                      setView("whiteboard");
                    }}
                  >
                    Open on Whiteboard →
                  </button>
                )}
                <button
                  type="button"
                  className="lw-ghost-btn" disabled={topicQuizBusy}
                  onClick={() => {
                    setTopicQuiz(null);setInitialGrade(null);
                    setTopicQuizEval(null);
                    setTopicQuizError(null);
                    setQuizAnswer("");
                    setConfidence(null);
                    setQuizMode("none");
                  }}
                >
                  Change topic
                </button>
              </div>
            </div>}

            {quizMode === "none" && (
              <div className="lw-wb-empty">
                <div className="lw-symbol"><ClassroomIcon name="quiz" size={34} /></div>
                <h1>Which topic should we test?</h1>
                <p>Compare two students’ rules. Decide whose reasoning holds up,
                  then test your answer with an experiment.</p>
                <form
                  className="lw-wb-bar"
                  style={{ width: "100%", maxWidth: 580 }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    void generateTopicQuiz(quizTopicDraft);
                  }}
                >
                  <input
                    type="text"
                    aria-label="Quiz topic"
                    placeholder="Try a topic like photosynthesis"
                    value={quizTopicDraft}
                    maxLength={200}
                    onChange={(e) => setQuizTopicDraft(e.target.value)}
                  />
                  <button
                    type="submit"
                    className="lw-send-btn"
                    disabled={topicQuizBusy || !quizTopicDraft.trim()}
                  >
                    {topicQuizBusy ? "Building…" : "Generate quiz"}
                  </button>
                </form>
                <div className="lw-chip-row">
                  {activeTopic && (
                    <button
                      type="button"
                      className="lw-chip lw-chip--accent"
                      onClick={() => void generateTopicQuiz(activeTopic)}
                    >
                      Current topic: {activeTopic.slice(0, 48)}
                    </button>
                  )}
                  <button
                    type="button"
                    className="lw-chip"
                    onClick={() =>
                      void generateTopicQuiz(
                        "Classification of living beings",
                      )
                    }
                  >
                    Classification of living beings
                  </button>
                  <button
                    type="button"
                    className="lw-chip"
                    onClick={() =>
                      void generateTopicQuiz("How HTTP requests work")
                    }
                  >
                    How HTTP requests work
                  </button>
                  <button
                    type="button"
                    className="lw-chip"
                    onClick={() => {
                      setQuizMode("binary_tree");
                      setQuizAnswer("");
                      setConfidence(null);
                      setNodeFocus(null);
                      void store
                        .getState()
                        .start(preferences, "binary_tree_v1");
                    }}
                  >
                    Binary Tree Guided Demo
                  </button>
                </div>
              </div>
            )}

            {quizMode === "topic" && (
              <>
                {topicQuizBusy && !topicQuiz && (
                  <div className="lw-wb-empty lw-loading" role="status">
                    <p>Generating Reasoning Check for &ldquo;{activeTopic}&rdquo;…</p>
                  </div>
                )}
                {topicQuizError && (
                  <div role="alert" className="lw-error">
                    {topicQuizError}
                    {!topicQuiz && <button type="button" className="lw-ghost-btn" onClick={()=>void generateTopicQuiz(activeTopic)}>Retry experiment</button>}
                  </div>
                )}
                {topicQuiz && (
                  <>
                    {topicQuiz.flowchart && (
                      <div className="lw-quiz-board">
                        <FlowchartBoard
                          spec={topicQuiz.flowchart}
                          onNodeSelect={(node) =>
                            handleNodeClick(node, "topic_quiz")
                          }
                        />
                      </div>
                    )}

                    <div className="spot-flaw-card" aria-label="Spot the flaw">
                      <p className="spot-flaw-title">
                        {topicQuiz.spotTheFlawQuestion}
                      </p>
                      <div className="spot-flaw-grid">
                        {topicQuiz.options.map((opt) => (
                          <div key={opt.id} className="spot-flaw-option">
                            <strong>
                              {opt.studentLabel}: &ldquo;{opt.verdict}&rdquo;
                            </strong>
                            <span>{opt.explanation}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <PredictionLab key={topicQuiz.quizId} quizId={topicQuiz.quizId}
                      experiment={topicQuiz.experiment} generated={!topicQuiz.builtIn && topicQuiz.mode==="live"}/>
                    {initialGrade && <div className="lw-quiz-card">
                      <strong>First explanation · {initialGrade.reasoning}</strong>
                      <q>{initialGrade.quote}</q>
                      <span>{initialGrade.feedback}</span>
                    </div>}
                    {!topicQuizEval && (
                      <div className="lw-quiz-card">
                        <p className="lw-quiz-prompt">{topicQuiz.prompt}</p>
                        <div
                          className="confidence-row"
                          role="group"
                          aria-label="Confidence"
                        >
                          <span>Confidence:</span>
                          {(
                            [
                              ["guessing", "Guessing"],
                              ["sure", "Sure"],
                              ["certain", "Certain"],
                            ] as const
                          ).map(([val, label]) => (
                            <button
                              key={val}
                              type="button"
                              data-active={
                                confidence === val ? "true" : undefined
                              }
                              onClick={() =>
                                setConfidence((cur) =>
                                  cur === val ? null : val,
                                )
                              }
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                        {topicQuiz.supportedExamples.length > 0 && (
                          <div
                            className="example-chips"
                            aria-label="Demo example answers"
                          >
                            <span>Demo examples:</span>
                            {topicQuiz.supportedExamples.map((ex) => (
                              <button
                                key={ex}
                                type="button"
                                onClick={() => setQuizAnswer(ex)}
                              >
                                {ex}
                              </button>
                            ))}
                          </div>
                        )}
                        <form
                          className="lw-composer-form"
                          onSubmit={(e) => {
                            e.preventDefault();
                            void submitTopicQuizAnswer(quizAnswer);
                          }}
                        >
                          <input
                            type="text"
                            aria-label="Question or check answer"
                            placeholder="Explain which student is right and why…"
                            value={quizAnswer}
                            maxLength={2000}
                            onChange={(e) => setQuizAnswer(e.target.value)}
                          />
                          <button
                            type="submit"
                            className="lw-send-btn"
                            disabled={topicQuizBusy || !quizAnswer.trim()}
                          >
                            {topicQuizBusy ? "Checking…" : "Submit"}
                          </button>
                        </form>
                      </div>
                    )}

                    {topicQuizEval && (() => {
                      const bucket = classifyCalibration(
                        topicQuizEval.verdict,
                        topicQuizEval.reasoning,
                        topicQuizEval.confidence ?? null,
                      );
                      const calMeta = CALIBRATION_META[bucket];
                      return (
                      <section
                        className="learning-receipt"
                        aria-label="Learning receipt"
                      >
                        <div className="receipt-header">
                          <div>
                            <span className="receipt-eyebrow">
                              LEARNING RECEIPT
                            </span>
                            <h3>{topicQuizEval.outcomeLabel}</h3>
                          </div>
                          <div className="diag-receipt-badges">
                            <span
                              className={`diag-pill diag-pill--${calMeta.tone}`}
                              data-calibration-bucket={bucket}
                            >
                              {calMeta.label}
                            </span>
                            <span className="receipt-source">
                              {topicQuizEval.source === "model_hypothesis"
                                ? "Model hypothesis (provisional)"
                                : "Scripted rubric"}
                            </span>
                          </div>
                        </div>
                        <dl className="receipt-grid">
                          <div className="receipt-row">
                            <dt>Calibration check</dt>
                            <dd>{calMeta.shortHint}</dd>
                          </div>
                          <div className="receipt-row">
                            <dt>Your explanation</dt>
                            <dd>
                              <q>{topicQuizEval.quote}</q>
                              <span className="receipt-meta">
                                {topicQuizEval.verdict} /{" "}
                                {topicQuizEval.reasoning}
                                {topicQuizEval.confidence
                                  ? ` · ${topicQuizEval.confidence}`
                                  : ""}
                              </span>
                            </dd>
                          </div>
                          <div className="receipt-row">
                            <dt>Feedback</dt>
                            <dd>{topicQuizEval.feedback}</dd>
                          </div>
                          {topicQuizEval.misconceptionNote && (
                            <div className="receipt-row">
                              <dt>Rule to watch</dt>
                              <dd>{topicQuizEval.misconceptionNote}</dd>
                            </div>
                          )}
                          <div className="receipt-row receipt-row--next">
                            <dt>Next step</dt>
                            <dd>{topicQuizEval.nextStep}</dd>
                          </div>
                        </dl>
                        <p className="receipt-footnote">
                          {initialGrade ? "Rechecked after feedback." : "First attempt."} Session-only evidence.

                        </p>
                        <button type="button" className="lw-send-btn" onClick={()=>{
                          setInitialGrade(previous=>previous??topicQuizEval);setTopicQuizEval(null);
                          setQuizAnswer("");setConfidence(null);
                        }}>Revise my explanation</button>
                      </section>
                      );
                    })()}
                  </>
                )}
              </>
            )}

            {quizMode === "binary_tree" && state.retry && (
              <button className="lw-send-btn" type="button" disabled={state.busy}
                onClick={() => void state.retry?.()}>Retry last step</button>
            )}
            {quizMode === "binary_tree" && !practice && (
              <div className="lw-wb-empty">
                {state.error ? <p role="alert">{state.error}</p> : <p>Binary Tree Reasoning Check</p>}
                <button
                  type="button"
                  className="lw-send-btn"
                  disabled={quizLocked}
                  onClick={() =>
                    void store.getState().start(preferences, "binary_tree_v1")
                  }
                >
                  Start Reasoning Check
                </button>
              </div>
            )}

            {quizMode === "binary_tree" && practice && (
              <>
                <ol className="reasoning-path" aria-label="Reasoning check progress">
                  {["Explain", "Experiment", "Apply", "Review"].map((label, index) => (
                    <li key={label} aria-current={index === activeStep ? "step" : undefined}>
                      {label}
                    </li>
                  ))}
                </ol>
                {practice.flowchart && (
                  <div className="lw-quiz-board">
                    <FlowchartBoard
                      spec={practice.flowchart}
                      onNodeSelect={(node) => handleNodeClick(node, "quiz")}
                    />
                  </div>
                )}

                {tutorFeedback && !nextSeg && (
                  <div className="lw-quiz-card" role="status">
                    <strong>Tutor feedback</strong>
                    <span>{tutorFeedback}</span>
                  </div>
                )}
                {practice.phase === "awaiting_recheck" && (
                  <BranchExperiment
                    key={practice.practiceId}
                    certain={practice.attempts[0]?.confidence === "certain"}
                  />
                )}
                {practice.spotTheFlaw && (
                  <div className="spot-flaw-card" aria-label="Spot the flaw">
                    <p className="spot-flaw-title">
                      {practice.spotTheFlaw.question}
                    </p>
                    <div className="spot-flaw-grid">
                      {practice.spotTheFlaw.options.map((opt) => (
                        <div key={opt.id} className="spot-flaw-option">
                          <strong>
                            {opt.studentLabel}: &ldquo;{opt.verdict}&rdquo;
                          </strong>
                          <span>{opt.explanation}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {nextSeg && (
                  <div className="practice-deliver-row">
                    <span>Feedback is ready.</span>
                    <button
                      type="button"
                      disabled={quizLocked}
                      onClick={() => void store.getState().deliver()}
                    >
                      Show tutor feedback
                    </button>
                  </div>
                )}

                {state.error && (
                  <p role="alert" className="lw-error">
                    {state.error}
                  </p>
                )}

                {!nextSeg && practice.phase !== "completed" &&
                  practice.phase !== "skipped" &&
                  pendingCheck && (
                    <div className="lw-quiz-card">
                      <p className="lw-quiz-prompt">{practice.promptText}</p>
                      <div
                        className="confidence-row"
                        role="group"
                        aria-label="Confidence"
                      >
                        <span>Confidence:</span>
                        {(
                          [
                            ["guessing", "Guessing"],
                            ["sure", "Sure"],
                            ["certain", "Certain"],
                          ] as const
                        ).map(([val, label]) => (
                          <button
                            key={val}
                            type="button"
                            data-active={confidence === val ? "true" : undefined}
                            onClick={() =>
                              setConfidence((cur) => (cur === val ? null : val))
                            }
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      {practice.phase !== "awaiting_transfer" && practice.supportedExamples.length > 0 && (
                        <div
                          className="example-chips"
                          aria-label="Demo example answers"
                        >
                          <span>Demo examples:</span>
                          {practice.supportedExamples.map((ex) => (
                            <button
                              key={ex}
                              type="button"
                              onClick={() => setQuizAnswer(ex)}
                            >
                              {ex}
                            </button>
                          ))}
                        </div>
                      )}
                      <form
                        className="lw-composer-form"
                        onSubmit={(e) => {
                          e.preventDefault();
                          const submitted = quizAnswer;
                          void store
                            .getState()
                            .ask(submitted, {
                              intent: "answer",
                              responseToMessageId: pendingCheck,
                              ...(confidence ? { confidence } : {}),
                            })
                            .then(() => {
                              if (!store.getState().error) {
                                setQuizAnswer("");
                                setConfidence(null);
                              }
                            });
                        }}
                      >
                        <input
                          type="text"
                          aria-label="Question or check answer"
                          placeholder="Write your verdict and why…"
                          value={quizAnswer}
                          maxLength={2000}
                          onChange={(e) => setQuizAnswer(e.target.value)}
                        />
                        <button
                          type="submit"
                          className="lw-send-btn"
                          disabled={quizLocked || !quizAnswer.trim()}
                        >
                          Submit
                        </button>
                      </form>
                      <div className="lw-quiz-card-foot">
                        <button
                          type="button"
                          className="lw-inline-link"
                          onClick={() => {
                            setNodeFocus(null);
                            setChatDraft(
                              `I have a doubt about: ${practice.promptText ?? "this binary tree question"}`,
                            );
                            setView("chat");
                          }}
                        >
                          {practice.phase === "awaiting_transfer"
                            ? "Ask in Chat (marks this challenge assisted)"
                            : "Ask a doubt in Chat (not graded)"}
                        </button>
                        <button
                          type="button"
                          className="lw-inline-link"
                          disabled={quizLocked}
                          onClick={() => void store.getState().skipPractice()}
                        >
                          Skip check
                        </button>
                      </div>
                    </div>
                  )}

                <PracticePanel practice={practice} />
              </>
            )}

            <DiagnosticLogPanel
              entries={diagnosticEntries}
              hasDynamic={topicQuizLog.length > 0}
              onClearDynamic={() => setTopicQuizLog([])}
            />
          </section>
        )}
      </main>
    </div>
  );
}
