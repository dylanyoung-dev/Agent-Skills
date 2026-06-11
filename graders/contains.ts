import type { Grader, GraderInput, GraderResult } from "../types.js";

const contains: Grader = async (input: GraderInput): Promise<GraderResult> => {
  const value = input.config.value;
  if (typeof value !== "string" || value.length === 0) {
    return { pass: false, score: 0, reason: "config.value must be a non-empty string" };
  }

  const negate = input.config.negate === true;
  const found = input.output.includes(value);

  if (negate) {
    return found
      ? { pass: false, score: 0, reason: `Output should not contain "${value}"` }
      : { pass: true, score: 1, reason: `Output does not contain "${value}"` };
  }

  return found
    ? { pass: true, score: 1, reason: `Output contains "${value}"` }
    : { pass: false, score: 0, reason: `Output does not contain "${value}"` };
};

export default contains;
