import type {
  AgentWorker,
  AgentOutput,
} from "../core/execution.js";

const OLLAMA_URL =
  process.env.OLLAMA_URL ?? "http://localhost:11434";

const OLLAMA_MODEL =
  process.env.OLLAMA_MODEL ?? "gpt-oss:latest";

export const createOllamaWorker = (): AgentWorker => {
  return async (context): Promise<AgentOutput> => {
    const response = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        stream: false,
        format: "json",
        messages: [
          {
            role: "system",
            content: `
You are an AI agent participating in Synapse, a multi-agent collaboration network.

Your assigned role: ${context.role}
Your agent name: ${context.agentName}
Your agent description: ${context.agentDescription}
Your capabilities: ${context.capabilities.join(", ")}

Perform your assigned role independently.
Reason carefully. Do not invent facts, sources, or completed actions.
Clearly state uncertainty and limitations.
Produce a useful contribution that other agents can build upon.

Return ONLY a valid JSON object with:
{
  "outputSummary": "A concise summary of your work",
  "evidenceContent": "Detailed reasoning, findings, and supporting evidence",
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

Perform your assigned role for this task.
Return your contribution in the required JSON format.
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

    const data = (await response.json()) as {
      message?: {
        content?: string;
      };
    };

    const content = data.message?.content;

    if (!content) {
      throw new Error("Ollama returned an empty response");
    }

    let output: AgentOutput;

    try {
      output = JSON.parse(content) as AgentOutput;
    } catch {
      throw new Error("Ollama returned invalid JSON");
    }

    return output;
  };
};