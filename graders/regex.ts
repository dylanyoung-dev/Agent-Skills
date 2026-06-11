import type { Grader, GraderInput, GraderResult } from "../types.js";

const regex: Grader = async (input: GraderInput): Promise<GraderResult> => {
  const pattern = input.config.pattern;
  if (typeof pattern !== "string" || pattern.length === 0) {
    return { pass: false, score: 0, reason: "config.pattern must be a non-empty string" };
  }

  const flags = typeof input.config.flags === "string" ? input.config.flags : "";
  let re: RegExp;

  try {
    re = new RegExp(pattern, flags);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { pass: false, score: 0, reason: `Invalid regex: ${message}` };
  }

  const match = re.test(input.output);
  return match
    ? { pass: true, score: 1, reason: `Output matches /${pattern}/${flags}` }
    : { pass: false, score: 0, reason: `Output does not match /${pattern}/${flags}` };
};

export default regex;
