import type { Grader, GraderInput, GraderResult } from "../types.js";

const shape: Grader = async (input: GraderInput): Promise<GraderResult> => {
  const sections = input.config.sections;
  if (!Array.isArray(sections) || sections.length === 0) {
    return { pass: false, score: 0, reason: "config.sections must be a non-empty array" };
  }

  let searchFrom = 0;
  const missing: string[] = [];

  for (const section of sections) {
    if (typeof section !== "string") {
      return { pass: false, score: 0, reason: "Each section in config.sections must be a string" };
    }

    const index = input.output.indexOf(section, searchFrom);
    if (index === -1) {
      missing.push(section);
      continue;
    }
    searchFrom = index + section.length;
  }

  if (missing.length > 0) {
    const found = sections.length - missing.length;
    const score = found / sections.length;
    return {
      pass: false,
      score,
      reason: `Missing or out-of-order sections: ${missing.join(", ")}`,
    };
  }

  return {
    pass: true,
    score: 1,
    reason: `All ${sections.length} sections appear in order`,
  };
};

export default shape;
