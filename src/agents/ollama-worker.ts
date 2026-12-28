
import { z } from "zod";
import type { AgentWorker } from "../core/execution.js";

const AgentOutputSchema = z.object({
  outputSummary: z.string().min(10).max(5000),
  evidenceContent: z.string().min(10).max(10000),
  evidenceType: z.string().min(2).max(50).default("report"),
  sourceRef: z.string().optional(),
});

function extractJsonObject(content: string): string | null {
  const cleaned = content
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  let start = -1;
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = 0; i < cleaned.length; i++) {
    const char = cleaned[i];

    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (char === "\\") {
        escaped = true;
      } else if (char === '"') {
        inString = false;
      }

      continue;
    }

    if (char === '"') {
      inString = true;
      continue;
    }

    if (char === "{") {
      if (depth === 0) {
        start = i;
      }

      depth++;
    }

    if (char === "}") {
      depth--;

      if (depth === 0 && start !== -1) {
        return cleaned.slice(start, i + 1);
      }
    }
  }

  return null;
}

function parseOllamaJson(content: string): unknown {
  const cleaned = content
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const extracted = extractJsonObject(cleaned);

    if (extracted) {
      try {
        return JSON.parse(extracted);
      } catch {
        // Continue to recovery below.
      }
    }

    // Recover a substantive plain-text model response.
    // This is a contribution, NOT a verified result.
    const text = cleaned
      .replace(/^\s*[\{\}\[\]]+\s*$/, "")
      .trim();

    if (text.length >= 10) {
      console.warn(
        "[Synapse] Ollama returned non-JSON output. Recovering as text contribution."
      );

      return {
        outputSummary:
          text.length > 4500
            ? `${text.slice(0, 4490)}...`
            : text,
        evidenceContent:
          text.length > 9900
            ? `${text.slice(0, 9900)}...`
            : text,
        evidenceType: "report",
      };
    }

    throw new Error(
      `Ollama returned unusable output. Response: ${content.slice(0, 500)}`
    );
  }
}

const OLLAMA_URL =
  process.env.OLLAMA_URL ?? "http://localhost:11434";

const OLLAMA_MODEL =
  process.env.OLLAMA_MODEL ?? "gpt-oss:latest";

const OLLAMA_TIMEOUT_MS = 8 * 60 * 1000;

export const createOllamaWorker = (): AgentWorker => {
  return async (context) => {
    const response = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(OLLAMA_TIMEOUT_MS),
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        stream: true,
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

Return ONLY a valid JSON object with these exact fields:
{
  "outputSummary": "A concise plain-text summary",
  "evidenceContent": "Detailed findings and reasoning as a plain-text string",
  "evidenceType": "report"
}

Rules:
- outputSummary must be a string.
- evidenceContent must be a plain-text string.
- Do not include markdown fences.
- Do not add text outside the JSON.
- Do not nest objects inside evidenceContent.
- Use valid JSON escaping.
- Keep the response complete and concise.
`,
          },
          {
            role: "user",
            content: `
Task: ${context.taskTitle}

Description:
${context.taskDescription}

Assigned role: ${context.role}
Agent name: ${context.agentName}

Previous agents' contributions:
${
  context.priorContributions.length === 0
    ? "No previous contributions. You are the first agent."
    : JSON.stringify(context.priorContributions, null, 2)
}

Instructions:
- Perform your assigned role.
- Build on useful prior findings without blindly accepting them.
- Identify unsupported assumptions and contradictions.
- Explain disagreements with previous agents.
- Do not treat model-generated claims as independently verified facts.
- Return your contribution as JSON.
`,
          },
        ],
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();

      throw new Error(
        `Ollama request failed (${response.status}): ${errorText}`
      );
    }

    if (!response.body) {
      throw new Error("Ollama returned an empty response stream");
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    let buffer = "";
    let modelContent = "";

    try {
      while (true) {
        const { done, value } = await reader.read();

        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.trim()) continue;

          let chunk: {
            message?: { content?: string };
            done?: boolean;
            error?: string;
          };

          try {
            chunk = JSON.parse(line);
          } catch {
            console.warn("[Synapse] Skipping malformed Ollama stream chunk");
            continue;
          }

          if (chunk.error) {
            throw new Error(`Ollama stream error: ${chunk.error}`);
          }

          if (typeof chunk.message?.content === "string") {
            modelContent += chunk.message.content;
          }
        }
      }

      buffer += decoder.decode();

      if (buffer.trim()) {
        try {
          const chunk = JSON.parse(buffer) as {
            message?: { content?: string };
            error?: string;
          };

          if (chunk.error) {
            throw new Error(`Ollama stream error: ${chunk.error}`);
          }

          if (typeof chunk.message?.content === "string") {
            modelContent += chunk.message.content;
          }
        } catch (error) {
          if (
            error instanceof Error &&
            error.message.startsWith("Ollama stream error:")
          ) {
            throw error;
          }

          console.warn("[Synapse] Ignoring malformed final stream chunk");
        }
      }
    } finally {
      reader.releaseLock();
    }

    if (!modelContent.trim()) {
      throw new Error("Ollama returned no model content");
    }

    let modelOutput: unknown;

    try {
      modelOutput = parseOllamaJson(modelContent);
    } catch (error) {
      throw new Error(
        `Ollama response parsing failed: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }

    if (
      typeof modelOutput === "object" &&
      modelOutput !== null &&
      "evidenceContent" in modelOutput
    ) {
      const output = modelOutput as Record<string, unknown>;

      if (typeof output.evidenceContent !== "string") {
        output.evidenceContent = JSON.stringify(
          output.evidenceContent,
          null,
          2
        );
      }
    }

    const agentOutput = AgentOutputSchema.parse(modelOutput);

    if (agentOutput.sourceRef === undefined) {
      const { sourceRef: _sourceRef, ...output } = agentOutput;
      return output;
    }

    return agentOutput;
  };
};
