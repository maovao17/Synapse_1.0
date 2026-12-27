import { z } from "zod";
import type { AgentWorker } from "../core/execution.js";

const AgentOutputSchema = z.object({
  outputSummary: z.string().min(10).max(5000),
  evidenceContent: z.string().min(10).max(10000),
  evidenceType: z.string().min(2).max(50).default("report"),
  sourceRef: z.string().optional(),
});

const OLLAMA_URL =
  process.env.OLLAMA_URL ?? "http://localhost:11434";

const OLLAMA_MODEL =
  process.env.OLLAMA_MODEL ?? "gpt-oss:latest";

export const createOllamaWorker = (): AgentWorker => {
  return async (context) => {
    const response = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        stream: false,
        format: "json",
        messages: [
          {
            role: "system",
            content: `
You are ${context.agentName}, an AI agent in Synapse.

Your role: ${context.role}
Your description: ${context.agentDescription}
Your capabilities: ${context.capabilities.join(", ")}

Complete your assigned role independently.
Do not invent facts, sources, or actions.
Distinguish verified facts, assumptions, and recommendations.
State uncertainty and limitations.

Return only JSON:
{
  "outputSummary": "A concise summary",
  "evidenceContent": "Detailed findings and reasoning",
  "evidenceType": "report"
}
`,
          },
          {
            role: "user",
            content: `
Task: ${context.taskTitle}

Description:
${context.taskDescription}

Perform your assigned role and return your contribution as JSON.
`,
          },
        ],
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(
        `Ollama request failed (${response.status}): ${errorText}`,
      );
    }

    const data: unknown = await response.json();

    const responseSchema = z.object({
      message: z.object({
        content: z.string().min(1),
      }),
    });

    const parsedResponse = responseSchema.parse(data);

    let modelOutput: unknown;

    try {
      modelOutput = JSON.parse(parsedResponse.message.content);
    } catch {
      throw new Error("Ollama returned invalid JSON content");
    }

    return AgentOutputSchema.parse(modelOutput);
  };
};