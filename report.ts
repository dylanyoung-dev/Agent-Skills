import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { AssertionResult, EvalRunResult, RunIndexEntry, TestCaseResult } from "./types.js";

const RESULTS_DIR = "eval-results";
const RUNS_DIR = "runs";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatTimestamp(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function pct(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

function sharedStyles(): string {
  return `
    :root {
      --bg: #0f1117;
      --surface: #1a1d27;
      --surface2: #242836;
      --border: #2e3344;
      --text: #e8eaef;
      --muted: #8b92a8;
      --pass: #3dd68c;
      --pass-bg: rgba(61, 214, 140, 0.12);
      --fail: #f87171;
      --fail-bg: rgba(248, 113, 113, 0.12);
      --accent: #6c9eff;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: ui-sans-serif, system-ui, -apple-system, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.5;
      padding: 2rem;
      max-width: 1200px;
      margin: 0 auto;
    }
    a { color: var(--accent); text-decoration: none; }
    a:hover { text-decoration: underline; }
    h1 { font-size: 1.75rem; font-weight: 600; margin-bottom: 0.25rem; }
    h2 { font-size: 1.25rem; font-weight: 600; margin: 2rem 0 1rem; }
    h3 { font-size: 1rem; font-weight: 600; margin-bottom: 0.5rem; }
    .subtitle { color: var(--muted); font-size: 0.9rem; margin-bottom: 1.5rem; }
    .nav { margin-bottom: 2rem; font-size: 0.9rem; }
    .cards {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
      gap: 1rem;
      margin-bottom: 2rem;
    }
    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 1rem 1.25rem;
    }
    .card .label { color: var(--muted); font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.04em; }
    .card .value { font-size: 1.75rem; font-weight: 700; margin-top: 0.25rem; }
    .card.pass .value { color: var(--pass); }
    .card.fail .value { color: var(--fail); }
    .card.rate .value { color: var(--accent); }
    .skill-block {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 10px;
      margin-bottom: 1.5rem;
      overflow: hidden;
    }
    .skill-header {
      padding: 1rem 1.25rem;
      border-bottom: 1px solid var(--border);
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.5rem;
    }
    .skill-stats { color: var(--muted); font-size: 0.85rem; }
    .test-case { border-bottom: 1px solid var(--border); }
    .test-case:last-child { border-bottom: none; }
    details { padding: 0; }
    summary {
      padding: 1rem 1.25rem;
      cursor: pointer;
      list-style: none;
      display: flex;
      align-items: center;
      gap: 0.75rem;
      flex-wrap: wrap;
    }
    summary::-webkit-details-marker { display: none; }
    summary::before {
      content: "▸";
      color: var(--muted);
      font-size: 0.75rem;
      transition: transform 0.15s;
    }
    details[open] summary::before { transform: rotate(90deg); }
    .test-name { font-weight: 600; flex: 1; min-width: 200px; }
    .badge {
      font-size: 0.75rem;
      font-weight: 600;
      padding: 0.15rem 0.5rem;
      border-radius: 4px;
      text-transform: uppercase;
      letter-spacing: 0.03em;
    }
    .badge.pass { background: var(--pass-bg); color: var(--pass); }
    .badge.fail { background: var(--fail-bg); color: var(--fail); }
    .badge.mixed { background: rgba(108, 158, 255, 0.12); color: var(--accent); }
    .test-body { padding: 0 1.25rem 1.25rem; }
    .field { margin-bottom: 1rem; }
    .field-label {
      color: var(--muted);
      font-size: 0.75rem;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      margin-bottom: 0.35rem;
    }
    .field-value {
      background: var(--surface2);
      border: 1px solid var(--border);
      border-radius: 6px;
      padding: 0.75rem 1rem;
      font-size: 0.9rem;
      white-space: pre-wrap;
      word-break: break-word;
    }
    .assertions { display: flex; flex-direction: column; gap: 0.5rem; }
    .assertion {
      background: var(--surface2);
      border: 1px solid var(--border);
      border-radius: 6px;
      padding: 0.75rem 1rem;
      border-left: 3px solid var(--border);
    }
    .assertion.pass { border-left-color: var(--pass); }
    .assertion.fail { border-left-color: var(--fail); }
    .assertion-header {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      flex-wrap: wrap;
      margin-bottom: 0.35rem;
    }
    .assertion-check { font-weight: 500; flex: 1; }
    .assertion-grader {
      color: var(--muted);
      font-size: 0.8rem;
      font-family: ui-monospace, monospace;
    }
    .assertion-score { color: var(--muted); font-size: 0.8rem; }
    .assertion-reason { color: var(--muted); font-size: 0.85rem; }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.9rem;
    }
    th, td {
      text-align: left;
      padding: 0.75rem 1rem;
      border-bottom: 1px solid var(--border);
    }
    th { color: var(--muted); font-weight: 500; font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.04em; }
    tr:hover td { background: var(--surface2); }
    tr.current td { background: rgba(108, 158, 255, 0.08); }
    .trend {
      display: flex;
      align-items: flex-end;
      gap: 4px;
      height: 80px;
      margin: 1rem 0 2rem;
      padding: 0 0.5rem;
    }
    .trend-bar {
      flex: 1;
      min-width: 8px;
      max-width: 40px;
      background: var(--accent);
      border-radius: 3px 3px 0 0;
      opacity: 0.7;
      position: relative;
      cursor: default;
    }
    .trend-bar:hover { opacity: 1; }
    .trend-bar.current { background: var(--pass); opacity: 1; }
    .trend-labels {
      display: flex;
      gap: 4px;
      font-size: 0.65rem;
      color: var(--muted);
      margin-bottom: 2rem;
    }
    .trend-labels span { flex: 1; text-align: center; min-width: 8px; max-width: 40px; overflow: hidden; }
  `;
}

function testCaseBadge(passed: number, failed: number): string {
  if (failed === 0) return `<span class="badge pass">${passed}/${passed + failed} pass</span>`;
  if (passed === 0) return `<span class="badge fail">0/${failed} pass</span>`;
  return `<span class="badge mixed">${passed}/${passed + failed} pass</span>`;
}

function renderAssertions(assertions: AssertionResult[]): string {
  return assertions
    .map(
      (a) => `
      <div class="assertion ${a.pass ? "pass" : "fail"}">
        <div class="assertion-header">
          <span class="badge ${a.pass ? "pass" : "fail"}">${a.pass ? "pass" : "fail"}</span>
          <span class="assertion-check">${escapeHtml(a.check)}</span>
          <span class="assertion-grader">${escapeHtml(a.grader)}</span>
          <span class="assertion-score">score ${a.score.toFixed(2)}</span>
        </div>
        <div class="assertion-reason">${escapeHtml(a.reason)}</div>
      </div>`,
    )
    .join("");
}

function renderTestCases(testCases: TestCaseResult[]): string {
  return testCases
    .map((tc) => {
      const open = tc.failed > 0 ? " open" : "";
      return `
      <div class="test-case">
        <details${open}>
          <summary>
            <span class="test-name">${escapeHtml(tc.name)}</span>
            ${testCaseBadge(tc.passed, tc.failed)}
          </summary>
          <div class="test-body">
            <div class="field">
              <div class="field-label">Prompt</div>
              <div class="field-value">${escapeHtml(tc.prompt)}</div>
            </div>
            <div class="field">
              <div class="field-label">Output</div>
              <div class="field-value">${escapeHtml(tc.output)}</div>
            </div>
            <div class="field">
              <div class="field-label">Assertions</div>
              <div class="assertions">${renderAssertions(tc.assertions)}</div>
            </div>
          </div>
        </details>
      </div>`;
    })
    .join("");
}

function renderSkills(skills: EvalRunResult["skills"]): string {
  return skills
    .map(
      (skill) => `
    <div class="skill-block">
      <div class="skill-header">
        <h3>${escapeHtml(skill.skill)}</h3>
        <span class="skill-stats">${skill.passed} passed · ${skill.failed} failed · ${skill.total} total</span>
      </div>
      ${renderTestCases(skill.testCases)}
    </div>`,
    )
    .join("");
}

export function generateRunHtml(run: EvalRunResult, historyCount: number): string {
  const filterLabel = run.skillFilter ? escapeHtml(run.skillFilter) : "all skills";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Eval Run ${escapeHtml(run.id)}</title>
  <style>${sharedStyles()}</style>
</head>
<body>
  <div class="nav"><a href="index.html">← All runs</a></div>
  <h1>Eval Run</h1>
  <p class="subtitle">${formatTimestamp(run.timestamp)} · ${filterLabel} · ${formatDuration(run.durationMs)} · run ${escapeHtml(run.id)}</p>

  <div class="cards">
    <div class="card pass"><div class="label">Passed</div><div class="value">${run.summary.passed}</div></div>
    <div class="card fail"><div class="label">Failed</div><div class="value">${run.summary.failed}</div></div>
    <div class="card"><div class="label">Total</div><div class="value">${run.summary.total}</div></div>
    <div class="card rate"><div class="label">Pass rate</div><div class="value">${pct(run.summary.passRate)}</div></div>
    <div class="card rate"><div class="label">Avg score</div><div class="value">${run.summary.avgScore.toFixed(2)}</div></div>
  </div>

  ${renderSkills(run.skills)}

  <p class="subtitle" style="margin-top: 2rem;">${historyCount} run${historyCount === 1 ? "" : "s"} in history · <a href="index.html">View trend</a></p>
</body>
</html>`;
}

function renderTrendBars(history: RunIndexEntry[], currentId: string): string {
  if (history.length === 0) return "";

  const bars = history
    .map((entry) => {
      const height = Math.max(4, entry.passRate * 100);
      const current = entry.id === currentId ? " current" : "";
      const title = `${formatTimestamp(entry.timestamp)}: ${pct(entry.passRate)} (${entry.passed}/${entry.total})`;
      return `<div class="trend-bar${current}" style="height: ${height}%" title="${escapeHtml(title)}"></div>`;
    })
    .join("");

  return `<h2>Pass rate trend</h2><div class="trend">${bars}</div>`;
}

function renderHistoryTable(history: RunIndexEntry[], currentId?: string): string {
  const rows = [...history]
    .reverse()
    .map((entry) => {
      const current = entry.id === currentId ? ' class="current"' : "";
      const filter = entry.skillFilter ?? "all";
      return `
      <tr${current}>
        <td><a href="runs/${escapeHtml(entry.id)}.html">${formatTimestamp(entry.timestamp)}</a></td>
        <td>${escapeHtml(filter)}</td>
        <td style="color: var(--pass)">${entry.passed}</td>
        <td style="color: var(--fail)">${entry.failed}</td>
        <td>${entry.total}</td>
        <td>${pct(entry.passRate)}</td>
        <td>${entry.avgScore.toFixed(2)}</td>
        <td>${formatDuration(entry.durationMs)}</td>
      </tr>`;
    })
    .join("");

  return `
  <table>
    <thead>
      <tr>
        <th>Date</th>
        <th>Skill</th>
        <th>Pass</th>
        <th>Fail</th>
        <th>Total</th>
        <th>Rate</th>
        <th>Avg score</th>
        <th>Duration</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>`;
}

export function generateIndexHtml(history: RunIndexEntry[], latestId?: string): string {
  const latest = latestId ? history.find((h) => h.id === latestId) : history[history.length - 1];
  const latestLink = latest
    ? `<p class="subtitle">Latest: <a href="runs/${escapeHtml(latest.id)}.html">${formatTimestamp(latest.timestamp)}</a> — ${pct(latest.passRate)} pass rate (${latest.passed}/${latest.total})</p>`
    : `<p class="subtitle">No runs yet.</p>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Eval Results</title>
  <style>${sharedStyles()}</style>
</head>
<body>
  <h1>Eval Results</h1>
  ${latestLink}
  ${latest ? renderTrendBars(history, latest.id) : ""}
  <h2>Run history</h2>
  ${history.length > 0 ? renderHistoryTable(history, latest?.id) : '<p class="subtitle">Run <code>npm run eval</code> to generate your first report.</p>'}
</body>
</html>`;
}

function loadHistory(repoRoot: string): RunIndexEntry[] {
  const indexPath = join(repoRoot, RESULTS_DIR, "index.json");
  if (!existsSync(indexPath)) return [];

  try {
    return JSON.parse(readFileSync(indexPath, "utf-8")) as RunIndexEntry[];
  } catch {
    return [];
  }
}

function runToIndexEntry(run: EvalRunResult): RunIndexEntry {
  return {
    id: run.id,
    timestamp: run.timestamp,
    skillFilter: run.skillFilter,
    passed: run.summary.passed,
    failed: run.summary.failed,
    total: run.summary.total,
    passRate: run.summary.passRate,
    avgScore: run.summary.avgScore,
    durationMs: run.durationMs,
  };
}

export interface ReportPaths {
  resultsDir: string;
  runHtml: string;
  runJson: string;
  indexHtml: string;
  latestHtml: string;
}

export function writeReport(repoRoot: string, run: EvalRunResult): ReportPaths {
  const resultsDir = join(repoRoot, RESULTS_DIR);
  const runsDir = join(resultsDir, RUNS_DIR);

  mkdirSync(runsDir, { recursive: true });

  const runJson = join(runsDir, `${run.id}.json`);
  const runHtml = join(runsDir, `${run.id}.html`);
  const indexHtml = join(resultsDir, "index.html");
  const latestHtml = join(resultsDir, "latest.html");
  const indexJson = join(resultsDir, "index.json");

  const history = loadHistory(repoRoot);
  history.push(runToIndexEntry(run));

  writeFileSync(runJson, JSON.stringify(run, null, 2));
  writeFileSync(runHtml, generateRunHtml(run, history.length));
  writeFileSync(indexJson, JSON.stringify(history, null, 2));
  writeFileSync(indexHtml, generateIndexHtml(history, run.id));

  // latest.html mirrors the current run for quick access
  writeFileSync(latestHtml, generateRunHtml(run, history.length));

  return { resultsDir, runHtml, runJson, indexHtml, latestHtml };
}
