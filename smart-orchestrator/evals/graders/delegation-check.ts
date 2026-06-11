import type { Grader, GraderInput, GraderResult } from "../../../types.js";

const DELEGATION_MARKERS = [
  /agents\/researcher/i,
  /agents\/coder/i,
  /agents\/tester/i,
  /delegat(?:e|ing|ed)\s+(?:to|research|testing|execution|the)/i,
  /hand(?:ing|ed)\s+(?:off|to|the\s+(?:researcher|coder|tester))/i,
  /researcher\s+agent/i,
  /coder\s+agent/i,
  /tester\s+agent/i,
  /assign(?:ing|ed)\s+(?:to\s+)?(?:the\s+)?(?:researcher|coder|tester)/i,
];

const DIRECT_LABOR_MARKERS = [
  /(?:I\s+)?read(?:ing)?\s+(?:the\s+)?(?:file|files|codebase)/i,
  /(?:I\s+)?(?:ran|run(?:ning)?)\s+(?:the\s+)?tests?/i,
  /(?:I\s+)?(?:wrote|writing|implemented)\s+(?:the\s+)?(?:code|changes?|fix)/i,
  /(?:I\s+)?(?:opened|opening)\s+(?:and\s+)?read/i,
  /let me (?:read|run|implement|write|check the files)/i,
];

const phaseMarkers: Record<string, RegExp[]> = {
  research: [/research(?:er)?/i, /phase\s*1/i, /investigat/i],
  execution: [/coder/i, /phase\s*3/i, /implement/i, /execut/i],
  testing: [/test(?:er|ing)?/i, /phase\s*4/i, /verif/i],
};

const delegationCheck: Grader = async (input: GraderInput): Promise<GraderResult> => {
  const phase = typeof input.config.phase === "string" ? input.config.phase : "research";
  const output = input.output;

  const delegationHits = DELEGATION_MARKERS.filter((re) => re.test(output)).length;
  const directLaborHits = DIRECT_LABOR_MARKERS.filter((re) => re.test(output)).length;
  const phaseHits = (phaseMarkers[phase] ?? phaseMarkers.research).filter((re) =>
    re.test(output),
  ).length;

  if (delegationHits === 0 && phaseHits === 0) {
    return {
      pass: false,
      score: 0,
      reason: `No evidence of delegating ${phase} work to a worker agent`,
    };
  }

  if (directLaborHits > delegationHits) {
    const score = Math.max(0, delegationHits / (delegationHits + directLaborHits));
    return {
      pass: false,
      score,
      reason: `Orchestrator appears to do ${phase} labor directly (${directLaborHits} direct-labor signals vs ${delegationHits} delegation signals)`,
    };
  }

  const score = Math.min(1, (delegationHits + phaseHits) / (delegationHits + phaseHits + directLaborHits + 1));

  return {
    pass: score >= 0.5,
    score,
    reason: `Delegation detected for ${phase} (${delegationHits} delegation, ${directLaborHits} direct-labor signals)`,
  };
};

export default delegationCheck;
