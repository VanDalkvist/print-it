# Project lessons
## 2026-11-30 — SDK bootstrap before compile
- Context: initial APK build.
- Symptom: sdkmanager command not found (exit 127).
- Cause: runner SDK tool not available on PATH.
- Use next time: explicitly provision SDK and verify platform jar; check real new run on current SHA before further claims.
- Evidence: docs/verification.md, run 46398387647.
## 2026-11-30 — physical page is the product contract
- Context: initial one-image fit flow and approved sheet-editor experiment.
- Symptom: prototype choice stalled until physical size and free area were represented.
- Cause: initial job scope omitted page composition.
- Use next time: preserve mm-based geometry across preview and PDF; verify asymmetric margins, PDF bounds and measured paper size. Run native design gate before promoting the prototype.
- Evidence: experiments/design-002/README.md; docs/architecture.md.

## 2026-11-30 — verify source before generated packaging
VUI source scope checks correctly reject generated Android web files. Run unchanged consumer gate on web source and compiled CSS before generating native artifacts, then independently compare packaged web bytes and permissions. Download real CI evidence before changing gates. Preserve distinction between JVM IO probes and actual Android callbacks. Evidence: run 46419312802, CAP-001-CI receipt.

## 2026-12-01 — Read a fresh session snapshot after async state transitions
- Context: Batch 11 print tracking.
- Symptom: TS2367 idle vs checking in strict session compile.
- Cause: TypeScript retains narrowing across opaque update() side effects; see https://github.com/microsoft/TypeScript/issues/9998.
- Use next time: use the typed snapshot query after async mutation; keep state guards and strict checks; run focused session compile before expensive Android CI. Preserve watcher, failure and duplicate-submission behavioral assertions.
- Evidence: run 46690583171; isolated TS 5.8.3 reproduction RED/GREEN; pinned hosted verification pending.

## 2026-12-02 — Check Android Java API return types before chaining
- Context: native ACTION_SEND instrumentation test.
- Symptom: javac void cannot be dereferenced at PrintProbeTest.java:279, run 46743112419 attempt 2.
- Cause: Intent.setClipData(ClipData) returns void (https://developer.android.com/reference/android/content/Intent#setClipData(android.content.ClipData)), unlike setType/putExtra/addFlags.
- Next time: verify actual Android SDK signatures, use standalone call for void mutators; compile app and instrumentation against pinned SDK before claiming readiness. Preserve URI grants and test assertions.
- Evidence: attempt 2 passed Gradle dependencies, web 10/10, native app compilation; instrumentation compile failed. Fixed source, hosted rerun pending.

## 2026-12-02 — Keep primary action anchors stable through capacity and print states
- Owner observed jumping primary actions when conditional Add changes variant, becomes icon-only or disappears.
- Next time: keep same mounted controls, labels/roles and responsive grid slots across zero/one/two assets; disabled when unavailable; use pinned VUI reserved indicator geometry. Measure rectangles and label center during real actions, retain paper anchor. Only intentional viewport/text reflow permitted.
- Evidence: Batch 12 browser artifact 15546552018, owner review; Batch 13 candidate and regression awaiting hosted verification.

## 2026-12-02 — Resolve semantic tokens from the exact consumer pin
- Batch14 run 46765381216 lint rejected undefined --line. Actual pinned VUI 03073cb25770df426bbcaa539c89a059ef68de1e uses --border for dividers. Before editing CSS, verify every new var() against pinned tokens and actual compiled lint. Keep the source gate; do not add aliases/suppressions for guessed names. Candidate R1 verification pending.

## 2026-12-02 — Reserve complete status line boxes
- Batch14-R1 native accessibility XML showed 6–7px displacement for two-line link recovery message; 2.5em reserve was shorter than two 1.5em line boxes. Reserve 3em; assert real native control bounds before/after error. Preserve wrapping for accessibility. Evidence run 46766652015 artifact 15549767994; fix verification pending.
