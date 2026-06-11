# Agent Skills

Personal AI agent skills repo with an eval framework. Skills follow the [Agent Skills open standard](https://github.com/npx-skills/skills) and work across Cursor, Claude Code, Codex, and other agents via `npx skills add`.

## Skills

| Skill | Description |
|---|---|
| [smart-orchestrator](smart-orchestrator/SKILL.md) | Judgment-first orchestration for complex multi-file tasks |

### Installing skills

Run from the project where you want the skill available. The CLI discovers skill folders (each with a `SKILL.md`) and wires them into your agent's skills directory.

**From GitHub:**

```bash
# Interactive — choose skills and target agents
npx skills add https://github.com/dylanyoung-dev/Agent-Skills

# Install only smart-orchestrator
npx skills add https://github.com/dylanyoung-dev/Agent-Skills --skill smart-orchestrator
```

**Local testing** (while developing in this repo):

```bash
npx skills add C:/Development/Agent-Skills --skill smart-orchestrator
```

The CLI supports many more options — global vs project scope (`-g`), targeting specific agents (`-a cursor`), non-interactive installs (`-y`), and more. See the [skills CLI docs](https://github.com/vercel-labs/skills) and [skills.sh](https://skills.sh) for the full reference.

## Eval Framework

TypeScript eval runner that discovers and runs test cases for any skill with an `evals/eval-config.json`.

### Setup

```bash
npm install
```

### Run evals

```bash
# All skills
npm run eval

# Single skill
npm run eval:skill smart-orchestrator

# Exit with code 1 when assertions fail (for CI)
npx tsx runner.ts --strict
```

A completed run exits 0 by default — assertion failures are reported in the HTML output, not as a process error. Use `--strict` if you need a non-zero exit code for CI.

Each run writes HTML reports to `eval-results/`:

| File | Purpose |
|---|---|
| `eval-results/latest.html` | Most recent run — open this first |
| `eval-results/index.html` | Run history with pass-rate trend |
| `eval-results/runs/<id>.html` | Individual run detail |
| `eval-results/runs/<id>.json` | Machine-readable run data |

Prior runs are preserved so you can track pass rate and average score over time as you improve skills or wire up agent invocation.

Reports open in your **default browser** automatically when a run finishes. To reopen the latest report without re-running evals:

```bash
npm run eval:open
```

Pass `--no-open` to skip auto-open (e.g. `npx tsx runner.ts --no-open`).

### Built-in graders

| Grader | Purpose |
|---|---|
| `contains` | String presence (with optional negation) |
| `regex` | Pattern matching |
| `shape` | Structural validation — ordered section headers |
| `llm-judge` | LLM-based grading via Anthropic API (requires `ANTHROPIC_API_KEY`) |

Copy `.env.example` to `.env` and set your API key. The eval runner loads `.env` from the repo root automatically.

Skills can define custom graders in `<skill>/evals/graders/`. The runner checks skill-local graders first, then falls back to root `graders/`.

### Build

```bash
npm run build
```

Bundles `runner.ts` to `dist/` via tsup. Evals are typically run via `tsx` during development.

## Project Structure

```
agent-skills/
├── graders/              # Global OOTB graders
├── report.ts             # HTML report generator
├── runner.ts             # Eval CLI entry point
├── types.ts              # Shared interfaces
├── eval-results/         # Generated reports (gitignored)
├── smart-orchestrator/   # Orchestrator skill
│   ├── SKILL.md
│   ├── agents/
│   ├── references/
│   └── evals/
└── package.json
```

## License

Private — not published.
