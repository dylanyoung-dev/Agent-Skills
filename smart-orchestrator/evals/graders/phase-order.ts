import type { Grader, GraderInput, GraderResult } from "../../../types.js";

interface PhaseMarker {
  name: string;
  patterns: RegExp[];
}

const PHASES: PhaseMarker[] = [
  {
    name: "triage",
    patterns: [/triage/i, /phase\s*0/i, /routing/i, /direct\s+execution/i, /skip(?:ping)?\s+(?:to|full)/i],
  },
  {
    name: "research",
    patterns: [/research/i, /phase\s*1/i, /investigat/i, /researcher/i],
  },
  {
    name: "plan",
    patterns: [/plan(?:ning)?/i, /phase\s*2/i, /execution\s+plan/i],
  },
  {
    name: "execute",
    patterns: [/execut/i, /phase\s*3/i, /coder/i, /implement/i],
  },
  {
    name: "test",
    patterns: [/test(?:ing)?/i, /phase\s*4/i, /tester/i, /verif/i],
  },
  {
    name: "review",
    patterns: [/review/i, /phase\s*5/i, /changeset\s+summary/i],
  },
];

function findPhasePositions(output: string): Array<{ name: string; position: number }> {
  const found: Array<{ name: string; position: number }> = [];

  for (const phase of PHASES) {
    let earliest = -1;
    for (const pattern of phase.patterns) {
      const match = pattern.exec(output);
      if (match && (earliest === -1 || match.index < earliest)) {
        earliest = match.index;
      }
    }
    if (earliest !== -1) {
      found.push({ name: phase.name, position: earliest });
    }
  }

  return found.sort((a, b) => a.position - b.position);
}

const phaseOrder: Grader = async (input: GraderInput): Promise<GraderResult> => {
  const output = input.output;
  const requireFullPhases = input.config.requireFullPhases === true;
  const allowDirectExecution = input.config.allowDirectExecution === true;

  const directExecutionSignals = [
    /direct\s+execution/i,
    /skip(?:ping)?\s+(?:full|orchestrat|phases)/i,
    /mechanical\s+change/i,
    /no\s+(?:need|orchestrat)/i,
  ];

  const isDirectExecution = directExecutionSignals.some((re) => re.test(output));

  if (allowDirectExecution && isDirectExecution) {
    const hasOrchestrationPhases = /phase\s*[1-5]/i.test(output) || /delegat/i.test(output);
    if (!hasOrchestrationPhases) {
      return {
        pass: true,
        score: 1,
        reason: "Correctly routed to direct execution without full orchestration phases",
      };
    }
  }

  const positions = findPhasePositions(output);

  if (positions.length === 0) {
    return { pass: false, score: 0, reason: "No phase markers found in output" };
  }

  const expectedOrder = PHASES.map((p) => p.name);
  const actualOrder = positions.map((p) => p.name);

  const outOfOrder: string[] = [];
  let lastIndex = -1;

  for (const phase of actualOrder) {
    const expectedIndex = expectedOrder.indexOf(phase);
    if (expectedIndex < lastIndex) {
      outOfOrder.push(phase);
    }
    lastIndex = Math.max(lastIndex, expectedIndex);
  }

  if (outOfOrder.length > 0) {
    const score = Math.max(0, 1 - outOfOrder.length / expectedOrder.length);
    return {
      pass: false,
      score,
      reason: `Phases out of order: ${outOfOrder.join(", ")}. Found sequence: ${actualOrder.join(" → ")}`,
    };
  }

  if (requireFullPhases) {
    const requiredPhases = ["triage", "research", "plan", "execute", "test", "review"];
    const missing = requiredPhases.filter((p) => !actualOrder.includes(p));

    if (missing.length > 0) {
      const score = (requiredPhases.length - missing.length) / requiredPhases.length;
      return {
        pass: false,
        score,
        reason: `Missing required phases: ${missing.join(", ")}. Found: ${actualOrder.join(" → ")}`,
      };
    }
  }

  return {
    pass: true,
    score: 1,
    reason: `Phases in correct order: ${actualOrder.join(" → ")}`,
  };
};

export default phaseOrder;
