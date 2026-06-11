export interface GraderInput {
  prompt: string;
  output: string;
  config: Record<string, unknown>;
}

export interface GraderResult {
  pass: boolean;
  score: number;
  reason: string;
}

export type Grader = (input: GraderInput) => Promise<GraderResult>;

export interface EvalAssertion {
  check: string;
  grader: string;
  args?: Record<string, unknown>;
  rubric?: string;
}

export interface EvalTestCase {
  name: string;
  prompt: string;
  assertions: EvalAssertion[];
}

export interface EvalConfig {
  skill: string;
  test_cases: EvalTestCase[];
}

export interface AssertionResult {
  check: string;
  grader: string;
  pass: boolean;
  score: number;
  reason: string;
  error?: boolean;
}

export interface TestCaseResult {
  name: string;
  prompt: string;
  output: string;
  assertions: AssertionResult[];
  passed: number;
  failed: number;
}

export interface SkillResult {
  skill: string;
  configPath: string;
  testCases: TestCaseResult[];
  passed: number;
  failed: number;
  total: number;
}

export interface EvalRunSummary {
  passed: number;
  failed: number;
  total: number;
  passRate: number;
  avgScore: number;
}

export interface EvalRunResult {
  id: string;
  timestamp: string;
  skillFilter?: string;
  skills: SkillResult[];
  summary: EvalRunSummary;
  durationMs: number;
}

export interface RunIndexEntry {
  id: string;
  timestamp: string;
  skillFilter?: string;
  passed: number;
  failed: number;
  total: number;
  passRate: number;
  avgScore: number;
  durationMs: number;
}
