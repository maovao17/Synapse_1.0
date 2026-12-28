
"use client";

import { useState } from "react";

type AgentResult = {
  agentId: string;
  agentName: string;
  role: string;
  outputSummary: string;
  evidenceContent: string;
  evidenceId: string;
};

type RunResult = {
  success: boolean;
  error?: string;
  result?: {
    taskId: string;
    status: string;
    agentResults: AgentResult[];
  };
};

type RunCollaborationProps = {
  onComplete?: () => void;
};

const agentStyles = [
  {
    color: "#60a5fa",
    bg: "rgba(59,130,246,0.10)",
    border: "rgba(59,130,246,0.25)",
    icon: "01",
  },
  {
    color: "#c084fc",
    bg: "rgba(168,85,247,0.10)",
    border: "rgba(168,85,247,0.25)",
    icon: "02",
  },
  {
    color: "#34d399",
    bg: "rgba(16,185,129,0.10)",
    border: "rgba(16,185,129,0.25)",
    icon: "03",
  },
];

export default function RunCollaboration({
  onComplete,
}: RunCollaborationProps) {
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<RunResult | null>(null);

  async function runCollaboration() {
    setLoading(true);
    setResponse(null);

    try {
      const API =
        process.env.NEXT_PUBLIC_API_URL ??
        "http://localhost:4000/api/dashboard";

      const res = await fetch(`${API}/run-collaboration`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: "Evaluate a new AI product launch",
          description:
            "Research the market for a new AI product, analyze its business potential, and independently verify the evidence and conclusions. Identify assumptions, numerical inconsistencies, risks, and practical recommendations.",
          createdBy: "human-demo",
          requiredRoles: [
            { role: "Scout", capability: "research" },
            { role: "Analyst", capability: "analysis" },
            { role: "Sentinel", capability: "verification" },
          ],
        }),
      });

      const data: RunResult = await res.json();

      if (!res.ok) {
        throw new Error(data.error ?? "Collaboration execution failed");
      }

      setResponse(data);

      if (data.success) {
        onComplete?.();
      }
    } catch (error) {
      setResponse({
        success: false,
        error:
          error instanceof Error ? error.message : "Request failed",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="rounded-2xl border border-white/10 bg-[#111318] p-6 text-white">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-indigo-400" />
            <p className="text-xs font-semibold tracking-[0.18em] text-indigo-400">
              AUTONOMOUS TEAM EXECUTION
            </p>
          </div>

          <h2 className="mt-3 text-2xl font-bold">
            Agent Collaboration
          </h2>

          <p className="mt-2 text-sm text-gray-400">
            Discover, collaborate, evaluate, and review.
          </p>
        </div>

        <button
          onClick={runCollaboration}
          disabled={loading}
          className="rounded-xl bg-indigo-600 px-6 py-3 font-semibold transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Agents Working..." : "▶ Run Collaboration"}
        </button>
      </div>

      {/* Agent pipeline */}
      <div className="mt-6 grid gap-3 md:grid-cols-3">
        {[
          {
            name: "Scout",
            role: "Market Research",
            description: "Finds information and builds the initial report.",
          },
          {
            name: "Analyst",
            role: "Business Analysis",
            description: "Evaluates findings, assumptions, and opportunities.",
          },
          {
            name: "Sentinel",
            role: "Evidence Review",
            description: "Reviews contributions and flags unsupported claims.",
          },
        ].map((agent, index) => {
          const style = agentStyles[index];

          return (
            <div
              key={agent.name}
              className="rounded-xl border p-4"
              style={{
                background: style.bg,
                borderColor: style.border,
              }}
            >
              <div className="flex items-center justify-between">
                <span
                  className="text-xs font-semibold tracking-wider"
                  style={{ color: style.color }}
                >
                  AGENT {style.icon}
                </span>

                <span className="text-xs text-gray-500">
                  Capability matched
                </span>
              </div>

              <h3
                className="mt-3 font-semibold"
                style={{ color: style.color }}
              >
                {agent.name}
              </h3>

              <p className="mt-1 text-sm text-gray-300">
                {agent.role}
              </p>

              <p className="mt-3 text-xs leading-5 text-gray-500">
                {agent.description}
              </p>
            </div>
          );
        })}
      </div>

      {/* Loading state */}
      {loading && (
        <div className="mt-6 rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-5">
          <div className="flex items-center gap-3">
            <span className="h-3 w-3 animate-pulse rounded-full bg-indigo-400" />
            <p className="font-medium text-indigo-300">
              Agents are collaborating through Ollama
            </p>
          </div>

          <p className="mt-3 text-sm leading-6 text-gray-400">
            Scout submits research. Analyst receives the research and
            adds an evaluation. Sentinel reviews the preceding
            contributions. Each output is persisted as evidence.
          </p>
        </div>
      )}

      {/* Failure */}
      {response && !response.success && (
        <div className="mt-6 rounded-xl border border-red-500/30 bg-red-500/10 p-5">
          <p className="font-semibold text-red-300">
            Execution failed
          </p>
          <p className="mt-2 text-sm text-red-200">
            {response.error}
          </p>
        </div>
      )}

      {/* Completed execution */}
      {response?.success && response.result && (
        <div className="mt-6 space-y-5">
          {/* Completion banner */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-5">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/10 text-lg text-emerald-400">
                ✓
              </div>

              <div>
                <h3 className="font-semibold text-emerald-300">
                  Collaboration completed
                </h3>

                <p className="mt-1 text-sm text-gray-400">
                  All assigned agents submitted their contributions.
                </p>
              </div>
            </div>

            <div className="rounded-full bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold tracking-wide text-emerald-400">
              {response.result.status.toUpperCase()}
            </div>
          </div>

          {/* Execution metadata */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
              <p className="text-xs text-gray-500">Agents involved</p>
              <p className="mt-2 text-xl font-bold">
                {response.result.agentResults.length}
              </p>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
              <p className="text-xs text-gray-500">Evidence generated</p>
              <p className="mt-2 text-xl font-bold">
                {response.result.agentResults.length}
              </p>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
              <p className="text-xs text-gray-500">Task status</p>
              <p className="mt-2 text-xl font-bold text-emerald-400">
                Completed
              </p>
            </div>
          </div>

          {/* Agent output cards */}
          <div>
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold">
                  Team execution report
                </h3>

                <p className="mt-1 text-sm text-gray-500">
                  Sequential contributions and evidence trail
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {response.result.agentResults.map((agent, index) => {
                const style = agentStyles[index % agentStyles.length];

                return (
                  <article
                    key={agent.evidenceId}
                    className="overflow-hidden rounded-xl border border-white/10 bg-white/[0.02]"
                  >
                    <div className="p-5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-sm font-bold"
                            style={{
                              color: style.color,
                              background: style.bg,
                            }}
                          >
                            {index + 1}
                          </div>

                          <div>
                            <h4 className="font-semibold">
                              {agent.agentName}
                            </h4>

                            <p className="mt-1 text-xs text-gray-500">
                              {agent.role}
                            </p>
                          </div>
                        </div>

                        <span className="rounded-full border border-white/10 px-3 py-1 text-xs text-gray-400">
                          Contribution saved
                        </span>
                      </div>

                      <p className="mt-4 text-sm leading-6 text-gray-300">
                        {agent.outputSummary}
                      </p>

                      <details className="mt-4 border-t border-white/10 pt-4">
                        <summary className="cursor-pointer text-sm font-medium text-indigo-400 transition hover:text-indigo-300">
                          Inspect evidence and reasoning
                        </summary>

                        <div className="mt-4 rounded-lg bg-black/20 p-4">
                          <pre className="max-h-80 overflow-auto whitespace-pre-wrap break-words text-xs leading-6 text-gray-400">
                            {agent.evidenceContent}
                          </pre>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs text-gray-500">
                            Evidence ID
                          </span>

                          <code className="break-all text-xs text-gray-500">
                            {agent.evidenceId}
                          </code>
                        </div>
                      </details>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>

          {/* Final contribution highlight */}
          {response.result.agentResults.length > 0 && (
            <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-5">
              <div className="flex items-center gap-2">
                <span className="text-indigo-400">◆</span>

                <h3 className="font-semibold text-indigo-300">
                  Final team contribution
                </h3>
              </div>

              <p className="mt-3 text-sm leading-6 text-gray-300">
                {
                  response.result.agentResults[
                    response.result.agentResults.length - 1
                  ].outputSummary
                }
              </p>

              <p className="mt-3 text-xs text-gray-500">
                Based on the final agent's submitted output. This is
                not an independent external fact check.
              </p>
            </div>
          )}

          <div className="rounded-lg border border-white/5 bg-white/[0.02] px-4 py-3">
            <p className="text-xs text-gray-500">
              Task ID
            </p>

            <code className="mt-1 block break-all text-xs text-gray-400">
              {response.result.taskId}
            </code>
          </div>
        </div>
      )}
    </section>
  );
}
