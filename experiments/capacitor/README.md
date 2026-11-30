# Capacitor experiments
Active statuses, gates and next step: [single implementation plan](../../docs/superpowers/plans/2026-11-30-capacitor-composition.md). Module contracts: [architecture](../../docs/architecture/capacitor-composition.md). Previous approved [design-002](../design-002/README.md) is composition evidence, not a native acceptance result.
Experiment IDs CAP-000 walking skeleton, CAP-010 geometry, CAP-020 PDF, CAP-030 import, CAP-040 print, CAP-050 editor, CAP-060 composition. Each executable probe gets receipt.md and references production-shaped module, synthetic fixture and observed evidence. Independent run does not imply production adoption; CAP-000 first, incremental composition after it. No new platform, packages or external data.

Batch 1 research receipts: [CAP-000-P](cap-000-p/receipt.md) BLOCKED, [CAP-010-P](cap-010-p/receipt.md) PASS (7 independent tests), [CAP-020-P](cap-020-p/receipt.md) PASS (reference geometry), [CAP-030-P](cap-030-p/receipt.md) FAIL adoption as-is. Each independent; no production status inferred. 

Batch 2: [viewport](cap-051-p/receipt.md) PASS 4/4; [media](cap-041-p/receipt.md) PASS 5/5; [normalization](cap-031-p/receipt.md) reuse decision; [runtime](cap-001-ci/receipt.md) PREPARED, manual dispatch. Launch scripts/run-experiments-macos.sh; runner installs SDK/dependencies. No physical print. Probes independent, CI jobs independent; common PDF oracle source reused.

Batch 3: [PDF copy](cap-040-p/receipt.md) PASS 5 groups; [bounded import](cap-030-p2/receipt.md) PASS 5 groups; archived PDF rechecked, VUI ordering repaired, fresh CI pending. Actual Android still open.

Batch 4 candidate: [Android PDF adapter](cap-040-a/receipt.md), [Android URI decoder](cap-030-a/receipt.md), hosted emulator verification pending. CAP-000 React bridge follows actual platform evidence.

Batch 4-R2 actual Android probes PASS (run 46480408796). Batch 5 [CAP-000-B](cap-000-b/receipt.md) calibration WebView-to-print candidate; actual CI pending.

Batch 5 calibration bridge CAP-000-B PASS, run 46482867423. Batch 6 [CAP-000-C](cap-000-c/receipt.md) integrated editor/import/PDF/print candidate, [consolidated CI](https://github.com/VanDalkvist/print-it/actions/runs/46489247753) in progress; local session contracts 4/4, independent oracle controls 6/6. Actual application evidence pending.
