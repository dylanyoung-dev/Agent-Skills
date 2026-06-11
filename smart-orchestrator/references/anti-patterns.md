# Anti-Patterns

Five failure modes that wreck agent workflows. The orchestrator is responsible for detecting and correcting these — workers won't always know they're drifting.

---

## The Yolo

**Coding without reading the codebase first.**

### How to recognize it

- The agent jumps straight to writing code on the first turn.
- File paths are guessed rather than discovered.
- New files are created when existing utilities already handle the case.
- The agent says "I'll create a new utility for this" without checking what exists.

### What the orchestrator should do

Stop execution immediately. Route to Phase 1 (research). If research was skipped due to triage, revisit triage — the task was misclassified. Do not let the coder continue on assumptions.

---

## The Assumption Cascade

**Building a plan on a wrong assumption, then cascading errors through every subsequent phase.**

### How to recognize it

- Research summary has unresolved open questions, but planning proceeded anyway.
- Plan steps reference files or APIs that don't exist in the codebase.
- Coder reports deviations on step 1 because the plan doesn't match reality.
- Each fix creates a new problem because the foundation was wrong.

### What the orchestrator should do

Halt the current phase. Send the researcher back with targeted follow-up questions on the specific assumptions that failed. Do not patch the plan — rebuild it from corrected research. If the assumption came from the user's request, clarify with the user before replanning.

---

## The Scope Creep

**"While I'm here, let me also..." — unplanned changes beyond the approved plan.**

### How to recognize it

- Diff includes files not mentioned in any plan step.
- Coder step log shows "also refactored X while touching Y."
- Changes address problems nobody asked to solve.
- Test count balloons because unrelated code was modified.

### What the orchestrator should do

In review (Phase 5), flag every change that doesn't trace to a plan step. Revert unplanned changes or send them back to the user as a separate task proposal. Do not accept scope creep as "thoroughness."

---

## The Patch Stack

**Patching test failures without understanding root cause.**

### How to recognize it

- Tester reports a failure and the coder immediately pushes a fix without investigation.
- Multiple small patches to the same area in quick succession.
- Tests pass but the fix doesn't connect to any plan step's intent.
- Comments like "try this instead" or "maybe if I change the mock..."

### What the orchestrator should do

Stop the auto-fix loop. Require the orchestrator to diagnose: is this a bug in the implementation, a wrong plan assumption, or a test environment issue? Route back to the appropriate phase — execution if it's an implementation bug, planning if the approach is wrong, research if the understanding is wrong. Never stack patches.

---

## The Convention Breaker

**Introducing new patterns into an existing codebase.**

### How to recognize it

- New files use different naming conventions than adjacent files.
- A new error-handling pattern appears when the codebase has an established one.
- Different import style, different test framework, different directory structure.
- "I used X because it's better" when the codebase consistently uses Y.

### What the orchestrator should do

In review, compare every new pattern against the research summary's Key Patterns section. Reject changes that introduce inconsistency. Send the coder back with specific convention references from the research. The bar for introducing a new pattern is high — it requires explicit user approval, not agent initiative.
