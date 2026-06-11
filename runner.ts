import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";
import { openInBrowser } from "./open-browser.js";
import { writeReport } from "./report.js";
import type {
  AssertionResult,
  EvalAssertion,
  EvalConfig,
  EvalRunResult,
  Grader,
  GraderInput,
  SkillResult,
  TestCaseResult,
} from "./types.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = __dirname;

const envPath = join(REPO_ROOT, ".env");
if (existsSync(envPath)) {
  process.loadEnvFile(envPath);
}

const GRADER_EXTENSIONS = [".ts", ".js", ".mjs"] as const;
const SPINNER_FRAMES = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"] as const;

const jiti = createJiti(import.meta.url, { interopDefault: true });

interface RunOptions {
  skill?: string;
  strict?: boolean;
  open: boolean;
}

function parseArgs(argv: string[]): RunOptions {
  const result: RunOptions = { open: true };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--skill" && argv[i + 1]) {
      result.skill = argv[++i];
    } else if (arg.startsWith("--skill=")) {
      result.skill = arg.slice("--skill=".length);
    } else if (arg === "--strict") {
      result.strict = true;
    } else if (arg === "--no-open") {
      result.open = false;
    }
  }

  return result;
}

function createSpinner() {
  let frame = 0;
  let message = "Running tests...";
  let interval: ReturnType<typeof setInterval> | undefined;
  const isTTY = process.stdout.isTTY === true;

  return {
    start(initialMessage = "Running tests...") {
      message = initialMessage;
      if (!isTTY) {
        console.log(message);
        return;
      }

      interval = setInterval(() => {
        const icon = SPINNER_FRAMES[frame++ % SPINNER_FRAMES.length];
        process.stdout.write(`\r${icon} ${message}`);
      }, 80);
    },
    update(nextMessage: string) {
      message = nextMessage;
      if (isTTY && interval) {
        const icon = SPINNER_FRAMES[frame % SPINNER_FRAMES.length];
        process.stdout.write(`\r${icon} ${message}`);
      }
    },
    stop() {
      if (interval) {
        clearInterval(interval);
        interval = undefined;
      }
      if (isTTY) {
        process.stdout.write("\r\x1b[K");
      }
    },
  };
}

function makeRunId(timestamp: Date): string {
  return timestamp.toISOString().replace(/[:.]/g, "-");
}

function discoverSkillEvals(skillFilter?: string): Array<{ skill: string; configPath: string }> {
  const results: Array<{ skill: string; configPath: string }> = [];

  for (const entry of readdirSync(REPO_ROOT)) {
    const entryPath = join(REPO_ROOT, entry);
    if (!statSync(entryPath).isDirectory()) continue;
    if (entry === "node_modules" || entry === "dist" || entry === "graders") continue;

    const configPath = join(entryPath, "evals", "eval-config.json");
    if (!existsSync(configPath)) continue;

    if (skillFilter && entry !== skillFilter) continue;

    results.push({ skill: entry, configPath });
  }

  return results.sort((a, b) => a.skill.localeCompare(b.skill));
}

function countAssertions(discovered: Array<{ skill: string; configPath: string }>): number {
  let total = 0;
  for (const { configPath } of discovered) {
    const config = loadEvalConfig(configPath);
    for (const testCase of config.test_cases) {
      total += testCase.assertions.length;
    }
  }
  return total;
}

function loadEvalConfig(configPath: string): EvalConfig {
  const raw = readFileSync(configPath, "utf-8");
  return JSON.parse(raw) as EvalConfig;
}

async function resolveGrader(skill: string, graderName: string): Promise<Grader> {
  const searchDirs = [
    join(REPO_ROOT, skill, "evals", "graders"),
    join(REPO_ROOT, "graders"),
  ];

  for (const dir of searchDirs) {
    for (const ext of GRADER_EXTENSIONS) {
      const filePath = join(dir, `${graderName}${ext}`);
      if (!existsSync(filePath)) continue;

      const mod = (await jiti.import(filePath)) as { default?: Grader };
      if (typeof mod.default !== "function") {
        throw new Error(`Grader "${graderName}" at ${filePath} has no default export`);
      }
      return mod.default;
    }
  }

  throw new Error(`Grader not found: ${graderName}`);
}

function buildGraderInput(
  prompt: string,
  output: string,
  assertion: EvalAssertion,
): GraderInput {
  return {
    prompt,
    output,
    config: {
      ...assertion.args,
      ...(assertion.rubric ? { _assertionRubric: assertion.rubric } : {}),
    },
  };
}

async function runAssertion(
  skill: string,
  prompt: string,
  output: string,
  assertion: EvalAssertion,
): Promise<AssertionResult> {
  try {
    const grader = await resolveGrader(skill, assertion.grader);
    const input = buildGraderInput(prompt, output, assertion);

    if (assertion.rubric && !input.config.rubric) {
      input.config.rubric = assertion.rubric;
    }

    const result = await grader(input);
    return {
      check: assertion.check,
      grader: assertion.grader,
      pass: result.pass,
      score: result.score,
      reason: result.reason,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      check: assertion.check,
      grader: assertion.grader,
      pass: false,
      score: 0,
      reason: message,
      error: true,
    };
  }
}

function summarizeAssertions(assertions: AssertionResult[]) {
  const passed = assertions.filter((a) => a.pass).length;
  const failed = assertions.length - passed;
  const avgScore =
    assertions.length > 0
      ? assertions.reduce((sum, a) => sum + a.score, 0) / assertions.length
      : 0;
  return { passed, failed, total: assertions.length, avgScore };
}

async function runEvals(options: RunOptions): Promise<number> {
  const { skill: skillFilter, strict, open } = options;
  const startTime = Date.now();
  const discovered = discoverSkillEvals(skillFilter);

  if (discovered.length === 0) {
    if (skillFilter) {
      console.error(`No evals found for skill: ${skillFilter}`);
    } else {
      console.error("No eval configs found. Expected */evals/eval-config.json");
    }
    return 1;
  }

  const totalAssertions = countAssertions(discovered);
  const spinner = createSpinner();
  spinner.start("Running tests...");
  let completedAssertions = 0;

  const skills: SkillResult[] = [];

  try {
    for (const { skill, configPath } of discovered) {
      const config = loadEvalConfig(configPath);
      const testCases: TestCaseResult[] = [];

      for (const testCase of config.test_cases) {
        // Placeholder — actual agent invocation is a future concern
        const output =
          "[placeholder: agent output not yet captured — eval framework scaffolding only]";

        const assertions: AssertionResult[] = [];
        for (const assertion of testCase.assertions) {
          spinner.update(
            `Running tests... (${completedAssertions + 1}/${totalAssertions}) ${testCase.name}`,
          );
          assertions.push(await runAssertion(skill, testCase.prompt, output, assertion));
          completedAssertions++;
        }

        const { passed, failed } = summarizeAssertions(assertions);
        testCases.push({
          name: testCase.name,
          prompt: testCase.prompt,
          output,
          assertions,
          passed,
          failed,
        });
      }

      const allAssertions = testCases.flatMap((tc) => tc.assertions);
      const summary = summarizeAssertions(allAssertions);

      skills.push({
        skill: config.skill || skill,
        configPath,
        testCases,
        passed: summary.passed,
        failed: summary.failed,
        total: summary.total,
      });
    }
  } finally {
    spinner.stop();
  }

  const allAssertions = skills.flatMap((s) => s.testCases.flatMap((tc) => tc.assertions));
  const overall = summarizeAssertions(allAssertions);
  const timestamp = new Date();

  const run: EvalRunResult = {
    id: makeRunId(timestamp),
    timestamp: timestamp.toISOString(),
    skillFilter,
    skills,
    summary: {
      passed: overall.passed,
      failed: overall.failed,
      total: overall.total,
      passRate: overall.total > 0 ? overall.passed / overall.total : 0,
      avgScore: overall.avgScore,
    },
    durationMs: Date.now() - startTime,
  };

  const paths = writeReport(REPO_ROOT, run);

  const status = run.summary.failed === 0 ? "All tests passed" : "Eval finished with failures";
  console.log(
    `\n✓ ${status}: ${run.summary.passed} passed, ${run.summary.failed} failed, ${run.summary.total} total (${(run.summary.passRate * 100).toFixed(1)}% pass rate)`,
  );
  console.log(`\nReports:`);
  console.log(`  Latest:  ${paths.latestHtml}`);
  console.log(`  Run:     ${paths.runHtml}`);
  console.log(`  History: ${paths.indexHtml}`);

  if (open) {
    openInBrowser(paths.latestHtml);
    console.log(`\n  Opened latest report in your default browser.`);
  } else {
    console.log(`\n  Open in browser: npm run eval:open`);
  }

  console.log();

  if (strict && run.summary.failed > 0) {
    return 1;
  }

  return 0;
}

const options = parseArgs(process.argv.slice(2));

try {
  const exitCode = await runEvals(options);
  process.exit(exitCode);
} catch (err) {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`\nEval failed: ${message}\n`);
  process.exit(1);
}
