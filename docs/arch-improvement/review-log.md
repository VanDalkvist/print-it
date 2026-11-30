# Arch improvement ledger
## Cycle 1 — 2026-11-30 — sheet editor architecture
S0–S7 planning candidate. Baseline main ce66b43d4ef54d96175d59ecf0f5679a078615ea; GitHub connector source inspected, no local worktree. Rules: AGENTS.md; arch-improvement-skills eeda1921e0cace214c2e04306db4e1dce82bb300; arch-rules-skills 51f28ab6317660e742db949dadff01d42a58c8ed; skills abf3e17cde0d6ddd8ac7582591403e9bd24b2f7c; baseline ai-meatbags/arch-rules fb2dfabfaf2c854fb447d1ed10ddd8c781c9c777. Canonical loop, orientation, memory, review, ledger, context, slice planning and Fowler read; relevant baseline excerpts and upstream sources consulted. No previous local memory files existed. Composition EXP-DESIGN-002 approved; native visual fidelity and actual print not yet accepted.
### Findings
- P1: PrintHelper SCALE_MODE_FIT in MainActivity.openPrint cannot express physical sheet geometry; new job not supported. AP-013/075. fix-now in planned Slice 0, execution blocked until Android toolchain verified.
- P1: MainActivity owns image/view/IO/printing; loadImage clears current image even on invalid replacement, no second object or existing-intent route. AP-020/021/013/043. fix-now in planned vertical slices.
- P2: No current verified APK or end-to-end print evidence. Run 46398387647 failed sdkmanager command not found, SDK bootstrap repair 7e1d370; new run absent at review. AP-075/076. blocked pending fresh manual dispatch.
- P2: Runtime input budget, actual asymmetric printer margins, cancel/repeat, process recreation behavior and signing unverified. AP-043/045/054/035. fix-now through tests and explicit contracts in plan; physical evidence blocked until device access.
- P3: broader persistence, auto packing, direct IPP, new component library — log-only, deferred by scope.
### Decisions / gates
Architecture candidate docs/architecture.md; plan docs/superpowers/plans/2026-11-30-sheet-editor.md. Plan reviewed against approved composition and AP-075/076. No production code changed. Runtime and independent review S8/S9 NOT_RUN; cycle open. Native UI gate NOT_VERIFIED; retain previous prototype evidence only. No release/tag or installation. No private inputs committed.
