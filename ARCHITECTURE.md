# ChalkTalk AI — architecture and contracts

[![ChalkTalk runtime architecture showing browser playback, the Next.js proxy, FastAPI session state and teaching and speech providers](docs/architecture.svg)](docs/architecture.svg)

## Planned ConstructEd 2026 extension boundary (not yet implemented — D43/D44)

To keep ConstructEd 2026 milestones **C1–C4** fast, reliable, and free of the 743-line general-purpose `visual_compiler.py`:

- **`FlowchartSpec` contract (planned `C1`):** renderer-agnostic JSON schema (`direction: "TB" | "LR"`, `nodes[]` with `id/label/kind/state`, `edges[]` with `id/from/to/label?/animated?`, optional `caption`). Zero coordinates, zero raw SVG/HTML, zero collision-search math.
- **React Flow board adapter (planned `C2`, `D44`):** `@xyflow/react` + `dagre` computes deterministic layered layout on the client, renders styled node kinds/states with smooth labeled/animated edges, auto-fits view, and maps **node clicks** directly to board-grounded doubt presets (*"Why is node B highlighted?"*). Audio-synced progressive SVG strokes are replaced on this board by **node/edge reveal + focus highlight + animated edges**.
- **Assessment & rubric module (planned `apps/api/app/services/practice.py`):** owns immutable prompt definitions, verdict/reasoning rules, confidence tags, deterministic branching, attempt records, and Learning Receipt projections — referencing only `FlowchartSpec` node/edge IDs.
- **Board-grounded doubt separation:** existing interruption/resume (`interrupt.v1`, `resume.v1`) and `pendingCheckId` keep free side doubts separate from assessed check submissions. Doubt chips and clicked-node actions feed the existing question route.
- **Landing surface (`/`):** reuses `apps/web/src/features/stageshow/` (or a compact static React Flow preview) for the *"Two students say 'Yes'"* hook and links directly into keyless Demo or Live mode.
- **Safe coexistence:** `visual_compiler.py` (743 lines; imported only by `openrouter.py`, `teaching.py`, `semantic_graph.py`) and the existing SVG `Whiteboard` remain untouched until after ConstructEd so baseline tests and `/dev/whiteboard` stay green.

Everything below describes the **implemented** ChalkTalk baseline (`8e6b7cd`, 2026-11-30).

---

## M5 registered-prefix interruption and resume (D38)

The current runtime has explicit session/device states, scoped synthesis tokens and idempotent interruption/resume REST transactions. Microphone press stops/samples local media, settles due strokes atomically and cancels future work before network reconciliation. The server commits only the registered operation prefix, safe bindings and aligned heard text; checks/evidence from a partial step do not commit. Turn IDs/epochs/revisions, pending-question tombstones and scoped AbortControllers fence stale work. A dedicated resume action starts a new turn using the saved original lesson and preserved scene, including nested doubts. See [sessions](docs/sessions.md) for contracts, ownership and actual limits. Normal full-step delivery remains; older statements below that all prefix reconciliation is future M5 work are historical. Persistent/refresh recovery, continuous VAD and live-device quality are not introduced.

## Measured lesson pipeline responsiveness (D37)

The current player prepares one successor during actual current playback, using explicit private prospective board/binding context. Canonical history/evidence/coverage still change only on ordered delivery. Speech bytes/alignment can prefetch one ahead; future playback waits for acknowledgement and verifies its starting snapshot. Automatic first-segment speech is optional, with autoplay/text recovery. Question/delivery bundle responses remove sequential canonical GETs; preparingIndex drives bounded polling. Stop/scope changes cancel owned preparation while retaining capacity for uncancellable provider threads. See [pipeline performance](docs/pipeline-performance.md) and the current PROGRESS handoff for measured results, numeric telemetry, exact new REST contracts and regression evidence. This supersedes older delivery-only generation/TTS loading descriptions below; M5 partial-prefix reconciliation remains unimplemented.

## Implemented M4 synchronization (D36)

The executable contract is documented in [synchronization](docs/synchronization.md). Paired SegmentPlan/BoardDocument synthesis inputs produce additive timeline.v1 events with stable command/object IDs, operation order, aligned timestamps and bounded animation durations. Original TTS characters must match narration canonically; phrase matching handles repeated occurrences, punctuation and Unicode without timing guesses. Invalid operations fail before synthesis; unresolved alignment fails explicitly. Original and normalized alignment remain separate.

One media-clock scheduler drives an independent snapshot/reducer executor and SVG progress renderer. Pause/waiting freeze progress; seeking reconstructs the current segment deterministically. Stop freezes applied classroom preview and cancels future work. Server board/history/evidence still commit after ended through whole-step delivery. M5 prefix reconciliation remains unimplemented. Twenty foreground silent events pass the 150 ms dispatch gate. Live speech/semantic timing remains unverified. Older M3 boundaries and proposed M4/M5 sketches below are historical where they differ from D36: no eventSeq, automatic re-synthesis or new acknowledgement endpoint was added.

Updated: 2026-11-30. M0/M1 and semantic readiness are implemented. M2 text teaching and M3 speech input/timestamped segment TTS/sequential playback have mocked/fixture/browser evidence. Full live teaching/voice quality remains open. Earlier TTS probes failed; later user feedback reports working playback with one observed metadata rejection still undiagnosed. M4 precise whiteboard synchronization is implemented with synthetic acceptance; partial-prefix interruption and PDF retrieval remain future work. The user-selected stack supersedes the earlier React/Node/Canvas proposal.

The authoritative handoff in [PROGRESS.md](PROGRESS.md) records a fresh local `google/gemma-4-31b-it` selection with automatic upstream routing; it is not the older `:free` override and does not prove the running server's settings or live compatibility. Code/example defaults remain Nemotron/Fireworks. Historical Nemotron evidence must not be attributed to Gemma; M2 narration correctness remains open.

## Implemented M3 speech input and output (D33/D34)

M3 speech output is now implemented separately: `POST /api/voice/synthesize` accepts one bounded narration from the existing protocol and returns ElevenLabs MP3 plus original/normalized character alignment. A reusable memory-only TTS service owns credential handling, provider limits and optional opt-in LRU/TTL caching. `SpeechPlayer` and `LessonAudio` consume ready segments sequentially; the existing whole-step text-delivery boundary commits only after audio ends. M4 now adds aligned drawing previews; partial audio acknowledgements remain M5. See [voice output](docs/voice-output.md) and D34 for contracts, lifecycle, privacy and pending live acceptance. This supersedes older statements below that all tutor speech remains planned.

`POST /api/voice/transcribe` accepts up to 2 MiB of raw WebM/Ogg/MP4/WAV audio and an en/hi/hinglish query preference. The same-origin Next.js rewrite forwards it to FastAPI. FastAPI validates the container and sends a fixed HTTPS multipart request through the existing locked httpx2 transport to Sarvam Saaras v4 (explicit v3 option). Provider credentials remain server-only. Pydantic/Zod plus `voice.v1` and authored shared fixtures define the transcript envelope. Browser capture lasts at most 25 seconds; provider requests have concurrency/time bounds and sanitized errors. Audio stays in memory. See [voice input](docs/voice-input.md) for exact modes, limits, lifecycle and manual acceptance checks.

The transcript populates the existing editable question; Ask uses the existing session revision/check-answer flow. STT does not mutate server teaching state or add conversation history. Speech services remain separately labeled live when teaching is a fixture. Tutor speech/alignment/playback are implemented as above; M4 precise synchronization has synthetic acceptance; audio-prefix reconciliation remains planned. M3 as a whole is not accepted complete. No live recognition/synthesis quality claim follows from mocked/synthetic-device tests.

## Bounded semantic graphs (D31)

For BFS/DFS capability requests, OpenRouter supplies a graph definition (graph/node/edge IDs, labels, direction, start, strategy, layered/grid preference), never coordinates. services/semantic_graph.py compiles complete 3-5-node reachable examples through existing VisualActions, VisualCompiler, connector routing and canonical validation before any delivery. The existing lesson binding registry stores graph identity and stable primitive IDs; no parallel scene store is introduced. Subsequent segment frames come from graph_facts.py and are rendered incrementally. The narrator receives prospective semantic facts, while the committed board stays authoritative. Legacy/non-graph paths and browser drawing contracts remain unchanged. Geometry passing does not establish narration correctness; see current PROGRESS.

## Delivered check lifecycle (D30)

Record.pending_check is server-owned and exposed as additive nullable SessionView.pendingCheckId (legacy Zod payloads default to null). Only delivered checks become pending. A delivered answer consumes its target; a new delivered check supersedes it. Delivery, rather than generation, commits evidence. Failed work retains the pending check. Explicit question intent avoids answer routing; explicit auto/answer adopts the current pending check. Legacy requests omitting intent keep their previous question behavior, and explicit responseToMessageId remains supported for the current check.

The classroom derives its answer target from that server field and offers separate-question mode. Live answer preparation requires an evidence-linked LearnerUpdate in the first segment and rejects exact normalized repeated checks. These are provisional model assessments, not a mastery oracle. OpenRouter's private schema requires the assessment field for that segment. Its visual prompt avoids contradictory raw-command instructions; canonical fixture/Gemini payloads keep their existing path.

Calculated graph traversal previews/nextFacts come from committed bindings and are explicitly prospective, never rendered-state claims. Ensures are idempotent without blanket highlights. Traversal controls current-node focus and disallows skipped forward states. Compiler label boxes use the renderer's wrapping estimate; real browser ink-bound checks supplement that estimate.

## Generic teaching-action boundary (D28)

The selected live adapter now generates a provider-only VisualAction union: keyed ensures for nodes, text, equations and plots; connections; highlights; and graph-traversal steps. `services/visual_compiler.py` compiles to the unchanged DrawingCommand/SegmentPlan protocol and layout metadata, using the canonical validator/reducer path. It has no topic-name routing. Existing fixture and legacy Gemini plans remain compatible.

Record.visual_keys is a session-local lesson-scoped ID registry. Full committed snapshots reach the compiler as a backend-only argument; compact committed catalogs reach the model. PreparedSegment carries remapped binding deltas internally, outside wire messages. A ready segment does not commit them: ordered delivery commits board and bindings together under existing epoch guards. Deletes retain stale key identity; failed or unplayed work cannot reserve identities in the committed catalog. M3/M4 will need explicit partial-prefix binding reconciliation.

Repeated ensures reuse IDs/positions and update permitted content. Conflicting types/shapes/edge endpoints and missing/deleted keys fail safely. Distinct keys are distinct declared objects; labels alone never cause a merge. The backend owns geometry, finite collision-aware placement, contained labels/groups and straight connector ports. Shared authored compiled fixtures are validated by Python and the existing TypeScript layout/SVG/KaTeX code. The private action grammar is versioned in contracts/visual-actions.v1.schema.json; existing browser exports are unchanged.

Breadth-first/depth-first traversal computes queue/stack, reachable order and visited state from ensured graph data. The model can explain delivered facts from the catalog; it cannot set traversal text through an ordinary ensure on that key. Mathematical correctness of arbitrary narration and selection of the appropriate computation are separate quality gates. New provider plans use one continuation value; isFinal and matching batch cues are derived before all canonical checks. See docs/teaching-actions.md for action semantics, limits, extension rules and acceptance evidence.

The historical D25-D27 transport notes below describe retained safeguards; D28 supersedes raw DrawingCommand generation for the selected OpenRouter provider projection. It does not add infrastructure, audio or a renderer replacement.

D29 connection correction: key-only connect reuses an existing edge without restating endpoints/direction. Omitted fields inherit stored identity; new edges require endpoints and default to directed. Undirected reversal is equivalent and keeps the original ID/geometry; genuine endpoint or direction changes still reject. The relaxed private input grammar does not change canonical browser commands or migrate existing process memory.

## Live teaching provider (D25, 2026-11-29)

`TEACHING_PROVIDER=openrouter` is the default; `OPENROUTER_MODEL` defaults to `nvidia/nemotron-3.5-lightning` (explicit alternatives are configurable after D27) and `OPENROUTER_API_KEY` stays server-only. OpenRouter uses its chat-completions JSON Schema response format with required parameter support. The existing command union, teacher prompt, application/reducer validation, single repair, 25-second transport timeout, 256 KiB response cap and two retained worker slots are reused. D25 initially required repeated cue/intent fields and a complete format example; D26 below replaces manual cue duplication for the selected OpenRouter adapter. Optional reasoning is disabled after incomplete output was observed. No schema validation or reference safety checks are bypassed.

BFS follow-up (D26): OpenRouter's provider projection requires fresh create IDs/semantics and the current lesson identity. It generates one visual batch with one explicit spoken visual reason; the adapter adds that reason to narration when absent and compiles an exact batch cue before unchanged canonical validation. Explanation is bounded to 299 code points, keeping reason plus explanation within the 600-code-point wire limit. Existing explicit cues are validated as supplied. One repair receives the same rejected candidate as untrusted assistant-message data, with sanitized rule-specific feedback and unchanged committed context. Rejected output is never persisted/logged or returned to the browser. Routing is explicitly Fireworks-only with `require_parameters=true` and `allow_fallbacks=false`; model and wire contracts are unchanged. Rate limits and invalid continuations remain visible failures.

Explicit `TEACHING_PROVIDER=gemini` retains the existing adapter and requires its own key/model. There is no silent model, free-tier, provider or fixture fallback. The browser displays a provider-neutral Live label. These transport changes do not alter the wire protocol or board state authority. Historical Gemini-specific implementation notes below describe that retained adapter, not the selected default.

### D27 diagnostics and configurable selection

Defaults remain Nemotron 3.5 Lightning/Fireworks/reasoning disabled, but bounded OPENROUTER_MODEL, OPENROUTER_UPSTREAM and OPENROUTER_REASONING settings now allow explicit candidate selection. Upstream auto omits provider order; reasoning default omits that parameter. Parameter support and no-fallback behavior remain mandatory. Current root `.env` was not changed. Alternative candidates need live compatibility evidence.

The OpenRouter schema projection excludes invalid turn-state choices before generation: unsupported destructive actions, unavailable citations, unlinked/late learner updates, later lesson metadata and over-budget output. Models may omit expectedRevision or emit null; they do not own concurrency assertions. Server session revisions/epochs and the canonical reducer's explicit revision checks remain intact. Every received plan still validates; no invalid field is silently dropped.

Classified failures carry specific code/path/hint into the one repair. Safe stage/code/path/attempt logs exclude raw input; bounded schema issues include only canonical names and error types. Duplicate feedback points to an existing board object or earlier operation by context index. Final TeachingError.code preserves the classified code; wire fields stay unchanged. Internal programming errors and unknown validation failures stop distinctly without a speculative extra model call. Full live BFS quality remains unaccepted even though diagnostics and state-safety regressions pass.

## M2.1 teaching protocol and context

Visual-coherence extension (D24): optional `teaching` metadata records conceptId, prerequisiteConceptIds and an exact narration span `visualPurpose`. Gemini-generated visual segments must provide this intent and matching ordered cues. Short board labels, semantic object reuse and speech-friendly narration are checked by a small teaching policy above the unchanged drawing grammar; invalid references/actions still pass through the existing schema/reducer validation. One feedback-guided repair receives a sanitized code/path/hint. Legacy envelopes remain readable, while fixtures/local reference actions supply authored metadata explicitly.

`introducedConceptIds` and `teachingFocus` derive from acknowledged tutor coverage in the same lesson, separately from learner understanding. Canonical delivered coverage excludes queued operations. D37 additionally allows a pending prerequisite only inside explicit private prospective context for one successor. Five authored demo sequences provide next-step hints; other topics rely on model-declared prerequisites plus human review. No new curriculum store, agent orchestration or fine-tuning exists. `CompletedSegment` now carries optional lessonId/teaching metadata for continuity. See `docs/teaching-evaluation.md` for the eight-case fixture baseline/refinement comparison and the unverified live-quality boundary.

M2.1 extends the existing text slice below. `Lesson` contains lessonId, topic, learningObjectives and optional outline. `TextSegment` carries lessonId/turnId/segmentId/index and the reusable `SegmentPlan`: narration, operations using the existing DrawingCommand union, optional lesson metadata, cues, referencedObjectIds, sourceReferences, check, learnerUpdate, layout and continuation. `isFinal` remains backward compatible; continuation is continue/awaiting_answer/complete. Legacy envelopes still parse; the server fills identity and continuation, and supplies a whole-narration cue when legacy operations lack one. See `contracts/teaching-context.v1.schema.json`, the other teaching exports and matching Zod schemas.

A narration cue contains cueId, exact phrase, occurrence, start/end edge and ordered operationIndices. Application validation requires unique cue IDs and complete ordered operation coverage; the phrase must occur in narration. No cue contains guessed milliseconds. M3/M4 must compile these phrases against actual TTS alignment; M2.1 performs no audio scheduling.

`TeachingContext` projects only the committed rendered board (revision, ordered objects, geometry, meaning and layout), submitted/delivered conversation, acknowledged completed segments, lesson/topic/objectives/outline, current student message, self-reported proficiency, explanation language, English academic terminology, pace, concepts/misconceptions and optional provided excerpts. It omits queued operations, viewport/animations and the command journal. An explicit topic starts a new lesson; context-aware follow-ups retain lesson ID and scene. Limits remain 100 scene objects/100 KiB context, six recent turns, eight segments per turn and one unacknowledged segment.

Question accepts optional `topic`, `responseToMessageId` and up to five caller-provided document excerpts (documentId/page/chunkId/text, at most 2,000 characters each). Sources are turn-scoped. Generated sourceReferences must match provided triples; the transcript labels these “Provided source”, not independently verified documents. This is a protocol/context seam, not PDF parsing, upload or retrieval.

Preferences add self-reported proficiency (unspecified/beginner/intermediate/advanced) and academicTerminologyLanguage fixed to en. A broader learnerUpdate must answer a delivered check from the same lesson, cite the current student message and quote its actual answer. Suspected misconceptions need descriptions. Only the first segment may update evidence; delivery commits it once and marks general model assessments as provisional `model_hypothesis`. The exact-answer binary-tree rubric remains `scripted_rubric` and now draws a zero-child leaf counterexample. Neither source validation nor quote matching proves conceptual correctness; general model quality remains unverified. Tutor narration, silence and language proficiency are not concept evidence.

Fixture scenes for binary search, Pythagoras, TCP congestion and gradient descent are compiled through existing TypeScript layout helpers into `fixtures/teaching-scenes.json`. Reused object IDs support highlights, graph updates and movement; layout intent is remapped/validated and committed with the segment. Demo topic changes conservatively request a fresh session if their authored geometry would occupy the existing scene; they do not silently reposition current objects. Model geometry remains bounded raw commands, without automatic overlap repair. Preserve omitted command fields when serializing: expanding optional semantic defaults to null would wrongly clear meaning on an ordinary update.

Gemini receives a dedicated `system_instruction` and schema-constrained direct SegmentPlan output, including the reused drawing union. Validate output/cues/IDs/source/student evidence against application state and permit one repair. Completed model-output text is read from current Interactions steps or the retained earlier flat envelope; thoughts/tool steps and incomplete status are excluded. The legacy Gemini live test remains opt-in and was not rerun for D25; no Gemini account compatibility is claimed. See D23 for official provider references, tradeoffs and the live compatibility gate.

## Implemented M2 text slice

Canonical executable contracts: `app/schemas/teaching.py`, exported `contracts/{session,turn,segment-plan,teaching-context}.v1.schema.json`, frontend `features/session/schema.ts`, shared `fixtures/teaching.json` and `teaching-m21.json`. M2 uses flat SessionView (preferences, lesson, ID/epoch/revisions, activeTurnId, expiry/mode, board, messages and concepts) and TurnView (lesson/turn identity, mode/status, immutable TextSegments, acknowledgedIndex, hasMore/error). M2.1 expands SegmentPlan as described above. The richer audio sketches later in this document remain plans.

| Implemented route                           | Behavior                                                                                                                             |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `POST /api/v1/sessions`                     | UUID requestId plus language/pace/captions; defaults Hinglish/normal/true. Returns 201 SessionView.                                  |
| `GET /api/v1/sessions/{sid}`                | Canonical committed SessionView, no-store; polling does not extend expiry.                                                           |
| `PATCH /api/v1/sessions/{sid}`              | requestId/baseRevision plus complete preferences, idle turns only; returns SessionView.                                              |
| `POST /api/v1/sessions/{sid}/turns`         | requestId/baseRevision/question; reserves epoch/turn and returns 202 TurnView. Language comes from session preferences.              |
| `GET /api/v1/sessions/{sid}/turns/{tid}`    | TurnView; optional afterSegmentIndex (-1 default); does not generate future work.                                                    |
| `POST /api/v1/sessions/{sid}/text-delivery` | requestId/baseRevision/turnId/epoch/segmentIndex; commits the next whole text segment from the server manifest, returns SessionView. |

The coordinator retains one projected, unacknowledged segment. Only explicit text delivery commits operations and tutor/check text; it then generates the next segment. Final delivery releases the turn. This is a trusted UI display acknowledgement, not proof of comprehension. It intentionally does not implement M5 partial-audio reconciliation. IDs are reserved from local aliases before publication. Mutations are locked, deduplicated for identical UUID/body/operation and rejected on revision/epoch conflicts. Schema errors are sanitized 422; conflicts 409; unknown/expired scope 404; body excess 413; capacity 429 with Retry-After. Application errors contain `{error:{code,message,retryable}}`, without echoing submitted data; the installed FastAPI body limiter returns its framework 413 response. Later proposed error/request envelopes must be reconciled with these executable contracts.

Bounds/expiry and alternatives are in D22. A 30-second lifespan sweeper and read-time cleanup expire sessions after 60 minutes idle and pending turns after 240 seconds. Single process only. Captions now expose the current segment narration when enabled. Pace remains stored preference metadata; playback-rate/voice-command controls are not implemented. All delivered text stays visible. Reload/start-fresh creates a new session; refresh recovery/multitab/audio-prefix behavior belongs to M5.

Fixture topics: binary tree/search, Pythagoras, TCP congestion control and gradient descent, with authored English/Hindi/Hinglish narration. Semantic/role/label and associated-text matching extends the spatial/ordinal/tree resolver; ties, unknown targets and invalid hierarchies clarify. Broad live language interpretation and teaching quality remain unverified. Destructive provider operations are rejected. The deterministic rubric and broader evidence-gated provisional model updates are described above.

The explicit legacy Gemini adapter uses the structured SegmentPlan/command schema, dedicated system instruction, one repair, bounded context and existing timeouts/transport slots. At its original checkpoint both Gemini settings were absent; that historical observation is not a current credential audit. Mocked transport evidence does not verify live account/schema compatibility. There is no fallback to canned lessons after provider failure. See D22/D23 and the current PROGRESS handoff for evidence and remaining verification.

## Components and ownership

Existing implemented architecture below (OpenRouter is the default teaching adapter; Gemini is explicit legacy selection). Planned ConstructEd 2026 additions (**C1–C4**) plug into the extension boundary at the top of this document.

```text
Next.js browser
  Capture + transcript UI ── REST ── FastAPI routes
  Zustand session/player store        │
  Audio clock → scheduler             ├─ Session service + revision/epoch lock
       ↓                              ├─ Turn coordinator → Gemini planner
  board reducer → SVG + KaTeX          ├─ Sarvam transcription adapter
  simulation registry                 ├─ ElevenLabs audio/alignment adapter
                                      ├─ Alignment/timeline compiler
                                      ├─ Artifact store + bounded job registry
                                      └─ PyMuPDF → page chunks → session memory (M6)
```

| Module                 | Responsibility and boundary                                                                                                                                                          |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Next.js UI             | Session/question screens, recording gestures, transcript, board controls, progress and errors. Interactive board/audio are client components. No provider calls in the browser.      |
| Zustand store          | Session metadata, optimistic rendered board, active turn/epoch, playback cursor, controls, student selection. Do not duplicate derived object state in independent component stores. |
| SVG renderer           | Render validated object models; no raw SVG strings. Pure geometry and stable keyed nodes. KaTeX renders bounded equation content with trust disabled and error handling.             |
| Board reducer          | Ordered create/update/delete/clear/highlight operations, ID/tombstone rules, revision transitions, snapshots and replay. Shared fixtures align Python and TypeScript behavior.       |
| Audio player/scheduler | Active audio element, actual media clock, due-event dispatch, buffering, pause, late-frame catchup, interruption and teardown.                                                       |
| FastAPI routes         | Pydantic request validation, session scope, HTTP status mapping, bounded multipart uploads; no teaching logic.                                                                       |
| Session service        | Implemented M2 authoritative board, conversation, learner evidence, preferences, epoch and turn; per-session mutation lock.                                                          |
| Turn coordinator       | Generate short segments incrementally, enforce budgets, validate plans, synthesize audio, compile anchors; discard canceled/stale results.                                           |
| Provider adapters      | Translate internal contracts to Gemini, Sarvam and ElevenLabs; normalize errors, enforce timeouts, never leak SDK payloads to UI.                                                    |
| Timeline compiler      | Map narration anchors to returned character alignment and measured audio duration. No model-authored absolute timestamps.                                                            |
| Document service       | Bounded PDF parsing, page-aware chunks, indexing jobs, session/document-scoped retrieval and citations.                                                                              |
| Simulation registry    | Developer-authored deterministic simulation definitions and bounded parameters; no dynamic code execution.                                                                           |
| Student-work service   | Persist authored strokes, selected-object feedback context; deterministic checks where supported. Vision interpretation is an unresolved optional adapter.                           |

## Repository layout

M0 created this layout; M1 populated the frontend board module and backend board/schema modules. Other future feature directories remain placeholders. `app/config.py` loads root settings; `app/export_contracts.py` exports/checks health, drawing-command and board-document schemas. The reusable frontend renderer is mounted in the classroom; `/dev/whiteboard` is a development-only playground. See `docs/whiteboard.md` for the implemented contract.

```text
apps/web/                       # Next.js + TypeScript + Tailwind
  src/app/                      # Routes/layout
  src/components/               # Session, capture, transcript, controls
  src/features/board/            # SVG objects, reducer, KaTeX integration
  src/features/player/           # Audio and scheduling
  src/features/session/          # Zustand and reconciliation
  src/features/simulations/      # Allowlisted implementations
  src/lib/api/                   # REST client and Zod boundaries
apps/api/                       # FastAPI + Python
  app/main.py
  app/api/                      # Versioned HTTP routes
  app/schemas/                  # Canonical Pydantic models
  app/services/                 # Session, turn, alignment, document services
  app/providers/                # Gemini, Sarvam, ElevenLabs; embedding adapter only if later justified
  app/board/                    # Server reducer and safe graph sampling
  app/simulations/               # Parameter validation and reference calculations
  app/storage/                   # In-memory repositories and artifact paths
  tests/
contracts/                      # Exported JSON Schema + TS bindings/Zod schemas
fixtures/                       # Valid/invalid payloads, safe audio/PDF fixtures
tests/e2e/                      # Browser workflows
docs/                           # Later test reports and demo instructions
.data/                          # Ignored audio/uploads/runtime files
```

The Python backend owns canonical Pydantic contracts and exports versioned JSON Schema. M0 uses explicit Zod counterparts with structural JSON Schema comparison and shared valid/invalid fixtures for the health contract. Extend this parity mechanism as new contracts arrive; schema-code generation remains optional if future complexity justifies a verified tool. Do not assume arbitrary Pydantic schemas are supported by Gemini: use a smaller provider-facing schema, then enforce full application constraints after parsing. The frontend never imports Python models directly.

## State and identifiers

M2 sessions/turns/segments use opaque server-issued UUIDs; future documents will follow this convention. M1 board IDs are unique stable ASCII identifiers (1–64 characters), including explicit readable fixture IDs; omitted create IDs generate UUIDs. In M2, planner-local aliases must map to reserved IDs before publication, and references to existing objects must resolve to known IDs. M1 is local board state only; authoritative session reconciliation remains M5.

```ts
type LanguageMode = "en" | "hi" | "hinglish";
type Session = {
  id: string;
  epoch: number;
  boardRevision: number;
  activeTurnId: string | null;
  expiresAt: string;
  language: LanguageMode;
  pace: "slow" | "normal" | "fast"; // Planned preference
  captionsEnabled: boolean; // Planned; default true
  learnerRevision: number; // Planned adaptation concurrency, separate from board revision
};
type BoardSnapshot = BoardDocument; // M1 envelope includes version, revision, objects, tombstones, appliedCommands
type Message = {
  id: string;
  role: "student" | "tutor";
  turnId: string;
  text: string;
  delivery: "submitted" | "completed" | "interrupted";
};
```

Keep full messages for the retained session, but supply at most the last six turns plus a bounded deterministic summary to the planner. Limit prompt board context to 100 objects, 2,000 points per stroke and 100 KiB serialized content; never silently omit relevant selected objects. If the session exceeds limits, request a new board/session or explicit selection. Include only delivered tutor text in conversational context; at interruption include the aligned spoken prefix and an interruption marker. Generated but unheard text is not treated as delivered teaching.

## Implemented board protocol v1.0 (M1)

Canonical models are in `apps/api/app/schemas/board.py`; Zod counterparts and discriminated TypeScript unions are in `apps/web/src/features/board/schema.ts`. The detailed payload table, examples, limits and extension procedure are in [docs/whiteboard.md](docs/whiteboard.md). This first implemented contract supersedes the earlier unimplemented `opId/op:create/rect/ellipse/graph` sketch.

```ts
type BoardObject = {
  id: string;
  author: "tutor" | "student";
  sourceTurnId: string | null;
  revision: number;
  highlighted: boolean;
  style: { stroke: Color; fill: Color | "none"; strokeWidth: 2 | 3 | 4 | 6 };
  data: BoardData; // kind: rectangle|circle|line|arrow|polygon|text|equation|function
  semantic?: SemanticMetadata | null; // Implemented optional meaning, unchanged geometry
};
type BoardDocument = {
  protocolVersion: "1.0";
  revision: number;
  objects: BoardObject[]; // Creation order is z-order
  tombstones: string[];
  appliedCommands: DrawingCommand[];
  layout?: LayoutMetadata | null; // Optional groups, contained labels, connector references and explicit overlap intent
};
```

All drawing commands require `commandId` and a `type` discriminant. Creates accept optional `id` and matching kind-specific `data`. Supported commands: `draw_rectangle`, `draw_circle`, `draw_line`, `draw_arrow`, `draw_polygon`, `write_text`, `write_equation`, `plot_function`, `highlight_object`, `move_object`, `update_object`, `erase_object`, `clear_board`. Mutations use `objectId` and optional `expectedRevision`; move targets the top-left of the object bounds. Update supplies complete same-kind data and/or a complete style; identity and ownership are immutable. Clear explicitly selects `scope:"tutor"|"all"`.

Novel commands advance board revision once; creations start at object revision 1; modifications increment object revision. Repeating an identical command ID/content is idempotent; conflicting reuse fails. Erase/clear preserve tombstones, so deleted IDs cannot be reused. Missing references and stale revisions reject the entire batch without changing state. Tutor clear preserves student objects, and tutor mutations cannot modify/delete student work. Full clear is a direct-control/future authorization action. Student input itself remains M8.

The local Zustand factory provides isolated boards, validated atomic execution, compact JSON serialization and atomic restore. Snapshot state includes the applied command journal, IDs and revisions, excluding viewport, animation and UI errors. Limits are 200 active objects, 1,000 tombstones, 2,000 journal entries, 200 commands per batch and 1 MiB UTF-8 per snapshot. Canonical exports are checked in Python; shared valid/invalid and replay fixtures check Python/TypeScript behavior. They do not prove every possible semantic input equivalent. Snapshot validation is not authentication.

SVG uses a 1200 × 800 logical viewport, fixed aspect ratio, cursor-centered zoom from 50–400%, drag/keyboard pan and reset controls. Geometry stays unchanged during viewport transformations. Plain text is escaped, approximately wrapped and clipped to supplied boxes. Bundled Noto Sans/Devanagari fonts cover the demo scripts. KaTeX 0.19.1 renders bounded allowlisted LaTeX inside a controlled foreignObject with trust disabled; malformed syntax has a plain-text fallback. No raw model markup, arbitrary SVG paths or resource URLs are accepted.

The M1 user request expands plotting from the proposed linear/quadratic registry to a restricted arithmetic parser. It supports numbers, x/pi/e, + - * / ^, parentheses and seven allowlisted single-argument math functions. Source, token, depth, exponent and sample budgets are bounded. Python and TypeScript implement the same grammar and sampling rules. Invalid/nonfinite samples and large discontinuity jumps split paths. No eval, code compilation or general expression language is used.

New objects use progressive SVG stroke/reveal animations with optional 0–4,000 ms durations (700 ms default); reduced-motion skips them. Restored objects do not replay animations. These are cosmetic M1 animations; M4 now drives synchronized drawing timing/progress from audio; M5 applied-prefix reconciliation remains planned. There is no narration scheduler or session authority in M1.

M2 validates projected board operations before publication and commits only acknowledged text segments. Future audio replay must commit only applied event prefixes. Audio routes and media scheduling are now implemented as described in D34/D36/D37; document routes and partial-prefix server reconciliation remain planned.

### Lightweight layout extension

The M1 layout extension in [docs/diagram-layout.md](docs/diagram-layout.md) adds deterministic painted bounds, shape/segment collision diagnostics, explicit contained-label/overlap relationships, flat groups, horizontal/vertical spacing, alignment, canvas fitting and labeled straight connectors. It compiles plans into existing move/update/create commands; it does not replace the renderer or add a graph framework. Group membership alone never suppresses collision errors. Layout helpers keep geometry within margins or fail clearly; raw drawing commands remain unchanged and diagnostics are advisory.

Optional layout metadata survives snapshots and is validated/pruned by Pydantic and Zod. Existing snapshots without it remain valid. Metadata changes do not advance drawing revisions; geometry changes still use the command journal. Python preserves intent but does not currently run the TypeScript placement/intersection algorithms. The development playground includes five layout examples, a bounds overlay and live diagnostics. No live teaching/provider/session behavior is introduced.

### Semantic readiness — implemented minimal extension

The existing model already had stable IDs, geometry/creation order, object and board revisions, sourceTurnId, tombstones, layout groups/labels/connectors and full JSON snapshots. It lacked an object's semantic label/role. Reuse those capabilities; do not add a second board or semantic database.

```ts
type SemanticMetadata = {
  label: string; // Trimmed human label; 1–160 Unicode code points; Hindi/English allowed
  role: string; // 1–48 character lowercase ASCII slug, e.g. tree_node, equation, subtree_root
  relationships?: {
    type:
      | "parent_of"
      | "child_of"
      | "part_of"
      | "labels"
      | "connects_to"
      | "explains";
    targetId: string;
  }[]; // At most 16, unique (type,targetId) pairs
};
```

Optional/null `semantic` is accepted on existing create commands, BoardObject and `update_object`. When supplied, label and role are required. Metadata-only update uses the same object ID/revision path; omitting semantic preserves it, and explicit null clears it. No new drawing command or renderer was introduced. Moving/updating style or geometry preserves meaning. Existing fixtures/snapshots without metadata remain valid. Strict older consumers must adopt the updated schemas to read new optional fields.

Relationships reference different active object IDs, not layout group IDs or tombstones. Unknown/self/duplicate relationships fail validation atomically. Create all target objects before adding forward relationships through update commands; generic per-command reference validation was not rewritten. On erase/clear, prune links to removed targets and increment each affected surviving object's revision once for that command; board revision advances once. Geometry, identity and original source attribution remain unchanged. Pruning is derived integrity cleanup, never silent repair of invalid newly supplied references.

Both reducers and snapshots preserve the same metadata, with shared fixtures/tests. No new agent-context serializer was needed: the existing full document already serializes geometry, semantics and layout. M2 projects bounded ordered objects with IDs, semantics, geometry and source/revision, excluding UI animation/viewport and command journals. The reference resolver uses explicit semantic topology; richer layout-topology planning remains a later extension. Deletion batches must simulate derived survivor-revision changes before assigning later expectedRevision values; do not reuse stale pre-batch object revisions.

Implemented M2 teaching validation requires meaningful annotations on relevant newly created tutor objects. Legacy missing metadata is not invented automatically; text/LaTeX/kind may be explicitly marked as fallback context. Semantic metadata is descriptive, not executable instructions, a truth guarantee or proof that a relationship graph is a valid tree. M2 reference resolution checks hierarchy, cycles and ambiguity before traversal/deletion.

### Semantic reference resolution — bounded text implemented at M2; voice planned

Do not implement voice or natural-language matching in the renderer.

- “Left node”: filter relevant semantic roles, compare logical centers within the stated group/board context, then resolve a unique stable ID. Pan/zoom does not change logical meaning. Clarify ties or missing context.
- “Second equation”: filter equations using role/kind with explicit fallback and use stable creation order, not array order from an arbitrary LLM response. Updates preserve creation order.
- “Right subtree”: identify the intended root using labels/geometry and parent_of/child_of relationships, then enumerate a bounded active-ID descendant set. Validate hierarchy/cycles, ambiguity and ownership before emitting individual existing erase commands. Flat layout groups alone do not establish a subtree.

M3 converts transcription into validated intent candidates; M5 executes interruption-sensitive actions under turn/epoch/revision rules. An unambiguous explicit remove request can execute after validation; ambiguity requires clarification. No fuzzy destructive action or arbitrary command execution.

### Adaptive evidence & keyless demo boundary

Implemented `Concept` tracking is session-local and evidence-linked; tutor narration, silence, and language preference never prove understanding or misconception. Planned ConstructEd 2026 **Reasoning Check** state (`PracticeView`, `PracticeAttempt`, **Learning Receipt**) extends this boundary via additive nullable fields — see [docs/constructed-2026-plan.md](https://github.com/psychic-singularity/TeachMe/blob/71c59a062e27dbe9b7f1592f13f3b94f09bdd088/docs/constructed-2026-plan.md).

`APP_MODE=fixture` runs completely keyless with explicitly labeled **Demo** teaching, selectable binary-tree/Pythagoras/TCP topics, and scripted checks. Missing provider keys never silently fall back to canned output.

## Current operational limits

- **Single-process MVP:** one FastAPI worker, in-process coordinator, per-session locks; STT and TTS each allow two concurrent upstream requests per process (429 on excess).
- **Input/media bounds:** teaching JSON ≤256 KiB / question ≤2,000 chars; STT raw audio ≤2 MiB / 25 s capture; TTS JSON ≤8 KiB / narration ≤600 chars / 60 s alignment & decoded-duration bounds.
- **Session lifetime:** expires after 60 minutes idle (swept at read time and every 30 s); API restart clears all sessions, boards, and evidence. No persistent DB or auth.
- **Memory-only voice:** STT/TTS audio stays in memory; browser object URLs are revoked on cleanup; optional TTS cache is bounded LRU/TTL.
- **Privacy & logs:** API keys are server-only; routine logs record IDs, stages, timing, counts, and error categories — never raw questions, transcripts, audio, or keys.

*Superseded early M4/M5 protocol sketches and out-of-scope previous-project designs (PDF RAG, simulations, handwriting assessment) were removed from this doc and remain in git history at commit `8e6b7cd`.*

## Verification and provider references

Use pytest for backend schemas, reducers, compiler, API and cancellation tests; frontend unit tests for Zod/reducer/scheduler; Playwright for browser journeys with controlled fixture audio. Check cross-language schema parity and reducer snapshots. Manually verify codecs, microphone permissions, autoplay, multilingual speech, labels/equations, semantic timing and provider cost.

Official references consulted on 2026-11-28: [Gemini structured outputs](https://ai.google.dev/gemini-api/docs/structured-output) supports structured JSON but does not remove the need for application validation; [ElevenLabs speech with timing](https://elevenlabs.io/docs/api-reference/text-to-speech/convert-with-timestamps) returns character alignment; [Sarvam transcription](https://docs.sarvam.ai/api-reference/speech-to-text/transcribe) documents transcription and code-mixed modes. These references inform adapter boundaries; selected model/voice compatibility and mixed-script timing still require live verification. Recheck official docs at integration time.
