import type { Grader, GraderInput, GraderResult } from "../types.js";

const DEFAULT_MODEL = "claude-haiku-4-5";

interface JudgeResponse {
  score: number;
  pass: boolean;
  reason: string;
}

const llmJudge: Grader = async (input: GraderInput): Promise<GraderResult> => {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return {
      pass: false,
      score: 0,
      reason: "ANTHROPIC_API_KEY is not set — LLM judge requires an API key",
    };
  }

  const rubric =
    (typeof input.config.rubric === "string" && input.config.rubric) ||
    (typeof input.config._assertionRubric === "string" && input.config._assertionRubric);

  if (!rubric) {
    return {
      pass: false,
      score: 0,
      reason: "No rubric provided — set assertion.rubric or config.rubric",
    };
  }

  const model = typeof input.config.model === "string" ? input.config.model : DEFAULT_MODEL;
  const passThreshold =
    typeof input.config.passThreshold === "number" ? input.config.passThreshold : 0.7;

  const systemPrompt = `You are an eval grader. Score the agent output against the rubric.
Respond with JSON only: {"score": <0-1>, "pass": <boolean>, "reason": "<brief explanation>"}
Set pass to true when score >= ${passThreshold}.`;

  const userPrompt = `## Original prompt
${input.prompt}

## Agent output
${input.output}

## Rubric
${rubric}

Grade the output. Return JSON only.`;

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        max_tokens: 512,
        system: systemPrompt,
        messages: [{ role: "user", content: userPrompt }],
      }),
    });

    if (!response.ok) {
      const body = await response.text();
      return {
        pass: false,
        score: 0,
        reason: `Anthropic API error (${response.status}): ${body.slice(0, 200)}`,
      };
    }

    const data = (await response.json()) as {
      content?: Array<{ type: string; text?: string }>;
    };

    const text = data.content?.find((block) => block.type === "text")?.text ?? "";
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return { pass: false, score: 0, reason: `LLM returned unparseable response: ${text.slice(0, 200)}` };
    }

    const parsed = JSON.parse(jsonMatch[0]) as JudgeResponse;
    const score = Math.max(0, Math.min(1, Number(parsed.score) || 0));

    return {
      pass: parsed.pass ?? score >= passThreshold,
      score,
      reason: parsed.reason || "LLM judge completed",
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { pass: false, score: 0, reason: `LLM judge failed: ${message}` };
  }
};

export default llmJudge;
