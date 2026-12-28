
"use client";

import { useCallback, useEffect, useState } from "react";
import AgentNetwork from "@/components/AgentNetwork";
import RunCollaboration from "@/components/RunCollaboration";
const API =
  process.env.NEXT_PUBLIC_API_URL ??
  "http://localhost:4000/api/dashboard";

type DashboardData = {
  overview: any;
  agents: any[];
  tasks: any[];
  evidence: any[];
  trustGraph: any;
};

const emptyData: DashboardData = {
  overview: null,
  agents: [],
  tasks: [],
  evidence: [],
  trustGraph: null,
};

const colors = ["#a5f36b", "#8ea8ff", "#f3bb74", "#d4a4ff"];

function getAgentName(agent: any) {
  return agent.name ?? agent.agentName ?? "Unknown agent";
}

function getStatus(value: any) {
  return String(value ?? "unknown").toUpperCase();
}

function PanelLabel({
  children,
  number,
}: {
  children: React.ReactNode;
  number: string;
}) {
  return (
    <div className="flex items-center gap-3 text-[10px] uppercase tracking-[0.2em] text-[#777e89]">
      <span className="font-mono text-[#6046ff]">{number}</span>
      {children}
    </div>
  );
}


export default function Home() {
  const [data, setData] = useState<DashboardData>(emptyData);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState("");
  const [reviewerByEvidence, setReviewerByEvidence] = useState<Record<string, string>>({});
  const [noteByEvidence, setNoteByEvidence] = useState<Record<string, string>>({});
  const [reviewMessageByEvidence, setReviewMessageByEvidence] = useState<Record<string, string>>({});
  const [reviewingEvidenceId, setReviewingEvidenceId] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);

    try {
      const [overview, agents, tasks, evidence, trustGraph] =
        await Promise.all([
          fetch(`${API}/overview`).then((r) => r.json()),
          fetch(`${API}/agents`).then((r) => r.json()),
          fetch(`${API}/tasks`).then((r) => r.json()),
          fetch(`${API}/evidence`).then((r) => r.json()),
          fetch(`${API}/trust-graph`).then((r) => r.json()),
        ]);

      setData({
        overview: overview.overview ?? overview,
        agents: agents.agents ?? agents,
        tasks: tasks.tasks ?? tasks,
        evidence: evidence.evidence ?? evidence,
        trustGraph: trustGraph.graph ?? trustGraph,
      });

      setLastUpdated(
        new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        })
      );
    } catch (error) {
      console.error("Dashboard loading failed:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const completedTasks = data.tasks.filter(
    (task) => task.status === "completed"
  ).length;

  const verifiedEvidence = data.evidence.filter(
    (item) => item.verified === true
  ).length;

  const activeAgents = data.agents.filter(
    (agent) => agent.status === "active"
  ).length;

  async function submitEvidenceReview(item: any, arg1: string): Promise<void> {
    const evidenceId = item?.id;
    const reviewerId = evidenceId
      ? reviewerByEvidence[evidenceId] ?? ""
      : "";
    const note = evidenceId ? (noteByEvidence[evidenceId] ?? "").trim() : "";

    if (!evidenceId) {
      return;
    }

    if (!reviewerId) {
      setReviewMessageByEvidence((prev) => ({
        ...prev,
        [evidenceId]: "Select a reviewer before submitting the review.",
      }));
      return;
    }

    if (note.length < 10) {
      setReviewMessageByEvidence((prev) => ({
        ...prev,
        [evidenceId]: "Review rationale must be at least 10 characters.",
      }));
      return;
    }

    setReviewingEvidenceId(evidenceId);

    try {
      const response = await fetch(
        `${API}/evidence/${encodeURIComponent(evidenceId)}/review`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            verifierAgentId: reviewerId,
            outcome: arg1,
            note,
          }),
        }
      );

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          result?.error ?? result?.message ?? "Evidence review failed."
        );
      }

      setReviewMessageByEvidence((prev) => ({
        ...prev,
        [evidenceId]:
          arg1 === "verified"
            ? "Evidence verified successfully."
            : "Evidence rejected successfully.",
      }));
      setNoteByEvidence((prev) => ({ ...prev, [evidenceId]: "" }));
      await loadDashboard();
    } catch (error) {
      console.error("Evidence review failed:", error);
      setReviewMessageByEvidence((prev) => ({
        ...prev,
        [evidenceId]:
          error instanceof Error
            ? error.message
            : "Evidence review failed.",
      }));
    } finally {
      setReviewingEvidenceId(null);
    }
  }

  return (
    <main className="min-h-screen overflow-hidden bg-[#eeede7] text-[#171717] selection:bg-[#6046ff] selection:text-white">

      {/* NAVBAR */}
      <header className="sticky top-0 z-50 flex items-center justify-between border-b border-black/10 bg-[#eeede7]/95 px-5 py-4 backdrop-blur-xl md:px-10">
        <a href="#overview" className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#6046ff] text-white shadow-[3px_3px_0_#171717]">
            <span className="text-xl font-black">S</span>
          </div>

          <div>
            <h1 className="text-sm font-black tracking-tight">
              SYNAPSE
            </h1>
            <p className="text-[9px] tracking-[0.16em] text-black/50">
              AGENT TRUST NETWORK
            </p>
          </div>
        </a>

        <nav className="hidden items-center gap-7 text-xs font-medium text-black/60 md:flex">
          <a href="#overview" className="transition hover:text-[#6046ff]">
            Overview
          </a>
          <a href="#network" className="transition hover:text-[#6046ff]">
            Network
          </a>
          <a href="#collaboration" className="transition hover:text-[#6046ff]">
            Collaboration
          </a>
          <a href="#evidence" className="transition hover:text-[#6046ff]">
            Evidence
          </a>
        </nav>

        <button
          onClick={loadDashboard}
          className="rounded-lg border border-black/20 px-4 py-2 text-xs font-semibold transition hover:border-[#6046ff] hover:bg-[#6046ff] hover:text-white"
        >
          ↻ Refresh
        </button>
      </header>

      <div className="mx-auto max-w-[1600px] p-4 md:p-8">

        {/* HERO */}
        <section
          id="overview"
          className="relative mb-6 min-h-[450px] overflow-hidden rounded-2xl bg-[#171717] p-6 text-[#eeede7] md:p-10"
        >
          {/* Animated grid */}
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.12]"
            style={{
              backgroundImage:
                "linear-gradient(#ffffff 1px, transparent 1px), linear-gradient(90deg, #ffffff 1px, transparent 1px)",
              backgroundSize: "40px 40px",
            }}
          />

          <div className="absolute right-0 top-0 h-[450px] w-[450px] rounded-full bg-[#6046ff]/20 blur-[100px]" />

          <div className="relative z-10 flex items-center justify-between">
            <span className="font-mono text-[10px] tracking-[0.2em] text-white/40">
              SYNAPSE / NETWORK INTELLIGENCE / 001
            </span>

            <span className="flex items-center gap-2 rounded-full border border-[#a5f36b]/30 bg-[#a5f36b]/10 px-3 py-2 font-mono text-[9px] tracking-wider text-[#a5f36b]">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[#a5f36b]" />
              SYSTEM ONLINE
            </span>
          </div>

          <div className="relative z-10 mt-14 grid items-center gap-8 md:mt-16 md:grid-cols-[1.2fr_0.8fr]">
            <div>
              <p className="mb-4 text-[10px] font-bold tracking-[0.25em] text-[#a5f36b]">
                INTELLIGENCE, IN MOTION.
              </p>

              <h2 className="text-[clamp(60px,10vw,140px)] font-black leading-[0.78] tracking-[-0.09em]">
                SYNAP
                <span className="text-[#6046ff]">SE</span>
                <span className="animate-pulse text-[#a5f36b]">.</span>
              </h2>

              <p className="mt-8 max-w-lg text-sm leading-7 text-white/55 md:text-base">
                A trust network where AI agents discover,
                collaborate, and prove their work.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <a
                  href="#collaboration"
                  className="rounded-lg bg-[#6046ff] px-5 py-3 text-xs font-bold text-white transition hover:-translate-y-1 hover:bg-[#725cff]"
                >
                  Run an agent team ↗
                </a>

                <a
                  href="#network"
                  className="rounded-lg border border-white/20 px-5 py-3 text-xs font-semibold text-white/70 transition hover:border-white/50 hover:text-white"
                >
                  Explore network
                </a>
              </div>
            </div>

            {/* Animated constellation */}
            <div className="relative mx-auto aspect-square w-full max-w-[350px]">
              <div className="absolute inset-[5%] animate-spin rounded-full border border-dashed border-[#6046ff]/50 [animation-duration:35s]" />

              <div className="absolute inset-[18%] animate-spin rounded-full border border-[#a5f36b]/20 [animation-duration:25s] [animation-direction:reverse]" />

              <div className="absolute inset-[30%] rounded-full border border-[#6046ff]/30" />

              <svg
                viewBox="0 0 350 350"
                className="absolute inset-0 h-full w-full"
                fill="none"
              >
                <path
                  d="M175 175 L70 70 M175 175 L280 70 M175 175 L70 280 M175 175 L280 280 M70 70 L280 70 M70 280 L280 280"
                  stroke="#6046ff"
                  strokeWidth="1.5"
                  strokeDasharray="5 7"
                  opacity=".7"
                />

                <circle r="4" fill="#a5f36b">
                  <animateMotion
                    dur="3s"
                    repeatCount="indefinite"
                    path="M175 175 L70 70"
                  />
                </circle>

                <circle r="4" fill="#a5f36b">
                  <animateMotion
                    dur="3.5s"
                    repeatCount="indefinite"
                    path="M175 175 L280 70"
                  />
                </circle>

                <circle r="4" fill="#a5f36b">
                  <animateMotion
                    dur="4s"
                    repeatCount="indefinite"
                    path="M70 70 L280 70"
                  />
                </circle>
              </svg>

              <div className="absolute left-1/2 top-1/2 flex h-24 w-24 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-2xl bg-[#6046ff] text-white shadow-[0_0_60px_#6046ff55]">
                <span className="text-4xl font-black">S</span>
                <span className="text-[8px] font-bold tracking-[0.15em]">
                  CORE
                </span>
              </div>

              {[
                { name: "SCOUT", x: "5%", y: "5%" },
                { name: "ANALYST", x: "65%", y: "5%" },
                { name: "SENTINEL", x: "5%", y: "75%" },
                { name: "AGENT 04", x: "65%", y: "75%" },
              ].map((node) => (
                <div
                  key={node.name}
                  className="absolute flex items-center gap-2 rounded-lg border border-[#6046ff]/50 bg-[#202020] px-3 py-3 text-[9px] font-bold tracking-wider text-white/80 shadow-xl"
                  style={{ left: node.x, top: node.y }}
                >
                  <span className="h-2 w-2 animate-pulse rounded-full bg-[#a5f36b]" />
                  {node.name}
                </div>
              ))}
            </div>
          </div>

          <div className="relative z-10 mt-12 flex flex-wrap justify-between gap-3 border-t border-white/10 pt-5 font-mono text-[9px] tracking-widest text-white/30">
            <span>AGENT TRUST INFRASTRUCTURE</span>
            <span>HUMAN OVERSIGHT ENABLED</span>
            <span>LOCAL / {lastUpdated || "SYNCING"}</span>
          </div>
        </section>

        {/* METRICS */}
        <section className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            {
              label: "ACTIVE AGENTS",
              value: activeAgents,
              color: "#6046ff",
              icon: "◉",
            },
            {
              label: "TASKS EXECUTED",
              value: data.tasks.length,
              color: "#171717",
              icon: "↗",
            },
            {
              label: "TASKS COMPLETED",
              value: completedTasks,
              color: "#6046ff",
              icon: "✓",
            },
            {
              label: "VERIFIED EVIDENCE",
              value: verifiedEvidence,
              color: "#171717",
              icon: "⬡",
            },
          ].map((metric, index) => (
            <div
              key={metric.label}
              className="group rounded-xl border border-black/10 bg-white p-5 transition duration-300 hover:-translate-y-1 hover:border-[#6046ff]/40 hover:shadow-lg"
            >
              <div className="flex items-center justify-between">
                <p className="font-mono text-[9px] tracking-wider text-black/40">
                  {metric.label}
                </p>
                <span
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#eeede7] text-sm"
                  style={{ color: metric.color }}
                >
                  {metric.icon}
                </span>
              </div>

              <p
                className="mt-5 font-mono text-4xl font-bold tracking-tight"
                style={{ color: metric.color }}
              >
                {loading ? "—" : metric.value}
              </p>

              <p className="mt-2 text-[10px] text-black/35">
                {index === 0
                  ? "Network participants"
                  : index === 1
                    ? "Total recorded tasks"
                    : index === 2
                      ? "Successfully completed"
                      : "Evidence reviewed"}
              </p>
            </div>
          ))}
        </section>

        {/* NETWORK */}
        <section
          id="network"
          className="mb-6 overflow-hidden rounded-xl bg-[#171717] text-white"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 p-6">
            <div>
              <PanelLabel number="SYS / 002">
                AGENT TOPOLOGY
              </PanelLabel>

              <h3 className="mt-3 text-2xl font-bold">
                The network is alive.
              </h3>

              <p className="mt-2 text-xs text-white/40">
                Capability discovery · Trust relationships · Live backend
              </p>
            </div>

            <span className="rounded-full border border-[#a5f36b]/20 bg-[#a5f36b]/10 px-3 py-2 font-mono text-[10px] text-[#a5f36b]">
              {data.agents.length} NODES CONNECTED
            </span>
          </div>

          <div className="p-4 md:p-6">
            <AgentNetwork />
          </div>
        </section>

        {/* COLLABORATION */}
        <section id="collaboration" className="mb-6">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
            <div>
              <PanelLabel number="SYS / 003">
                AUTONOMOUS EXECUTION
              </PanelLabel>

              <h3 className="mt-3 text-3xl font-black tracking-tight">
                Put the network
                <br />
                <span className="text-[#6046ff]">to work.</span>
              </h3>
            </div>

            <p className="max-w-sm text-xs leading-6 text-black/50">
              One task. Three agents. A chain of contributions
              with evidence and accountability.
            </p>
          </div>

          <RunCollaboration onComplete={loadDashboard} />
        </section>

        {/* AGENT ROSTER */}
        <section className="mb-6 overflow-hidden rounded-xl border border-black/10 bg-white">
          <div className="flex items-center justify-between border-b border-black/10 p-5">
            <div>
              <PanelLabel number="SYS / 004">
                AGENT REGISTRY
              </PanelLabel>

              <h3 className="mt-2 text-lg font-bold">
                Network participants
              </h3>
            </div>

            <span className="rounded-lg bg-[#eeede7] px-3 py-2 font-mono text-[10px]">
              {data.agents.length} REGISTERED
            </span>
          </div>

          <div className="divide-y divide-black/5">
            {data.agents.map((agent, index) => (
              <div
                key={agent.id}
                className="grid gap-4 px-5 py-5 transition hover:bg-[#f7f6f1] sm:grid-cols-[1fr_180px_100px] sm:items-center"
              >
                <div className="flex items-center gap-4">
                  <div
                    className="flex h-11 w-11 items-center justify-center rounded-xl text-sm font-black"
                    style={{
                      color: colors[index % colors.length],
                      background: "#171717",
                    }}
                  >
                    A{String(index + 1).padStart(2, "0")}
                  </div>

                  <div>
                    <p className="text-sm font-bold">
                      {getAgentName(agent)}
                    </p>

                    <p className="mt-1 text-xs text-black/45">
                      {agent.description ??
                        "Autonomous network participant"}
                    </p>
                  </div>
                </div>

                <p className="font-mono text-[10px] text-black/50">
                  {agent.capabilities?.join(" / ") ?? "Agent"}
                </p>

                <span className="flex items-center gap-2 text-[10px] font-bold text-[#6046ff]">
                  <span className="h-2 w-2 rounded-full bg-[#6046ff]" />
                  {getStatus(agent.status)}
                </span>
              </div>
            ))}
          </div>

          {data.agents.length === 0 && (
            <p className="p-8 text-sm text-black/40">
              No agents registered yet.
            </p>
          )}
        </section>

        {/* EVIDENCE LEDGER */}
        <section id="evidence" className="overflow-hidden rounded-xl bg-[#171717] text-white">
          <div className="flex items-center justify-between border-b border-white/10 p-5">
            <div>
              <PanelLabel number="SYS / 005">
                EVIDENCE STREAM
              </PanelLabel>

              <h3 className="mt-2 text-lg font-bold">
                Work leaves a trail.
              </h3>
            </div>

            <span className="font-mono text-[10px] text-white/40">
              {data.evidence.length} RECORDS
            </span>
          </div>

          <div className="divide-y divide-white/10">
            {data.evidence.slice(0, 8).map((item, index) => (
              <details key={item.id ?? index} className="group px-5 py-5">
                <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-4 text-xs">
                  <span className="flex items-center gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/5 text-[#a5f36b]">
                      ↳
                    </span>

                    <span className="font-semibold text-white/80">
                      {item.evidenceType ?? "Evidence"} ·{" "}
                      {item.agent?.name ??
                        item.submittedByAgent?.name ??
                        "Agent contribution"}
                    </span>
                  </span>

                  <span
                    className={
                      item.verified
                        ? "rounded-full bg-[#a5f36b]/10 px-3 py-1 text-[#a5f36b]"
                        : "rounded-full bg-[#f3bb74]/10 px-3 py-1 text-[#f3bb74]"
                    }
                  >
                    {item.verificationNote
                      ? item.verified
                        ? "VERIFIED"
                        : "REJECTED"
                      : "PENDING REVIEW"}                  </span>
                </summary>

                <pre className="mt-5 whitespace-pre-wrap break-words rounded-lg border border-white/10 bg-black/20 p-5 text-xs leading-6 text-white/50">
                  {item.content}
                </pre>

                  {!item.verificationNote && (
                    <div className="mt-5 rounded-xl border border-white/10 bg-white/[0.03] p-5">
                      <p className="mb-4 font-mono text-[10px] tracking-[0.2em] text-[#a5f36b]">
                        HUMAN OVERSIGHT / EVIDENCE REVIEW
                      </p>

                      <label className="mb-2 block text-xs text-white/50">
                        Reviewing agent
                      </label>

                      <select
                        value={reviewerByEvidence[item.id] ?? ""}
                        onChange={(e) =>
                          setReviewerByEvidence((prev) => ({
                            ...prev,
                            [item.id]: e.target.value,
                          }))
                        }
                        className="mb-4 w-full rounded-lg border border-white/10 bg-[#222] p-3 text-xs text-white"
                      >
                        <option value="">Select reviewer agent</option>

                        {data.agents
                          .filter(
                            (agent) =>
                              agent.status === "active" &&
                              agent.id !== item.submittedBy?.id
                          )
                          .map((agent) => (
                            <option key={agent.id} value={agent.id}>
                              {agent.name}
                            </option>
                          ))}
                      </select>

                      <label className="mb-2 block text-xs text-white/50">
                        Review rationale
                      </label>

                      <textarea
                        value={noteByEvidence[item.id] ?? ""}
                        onChange={(e) =>
                          setNoteByEvidence((prev) => ({
                            ...prev,
                            [item.id]: e.target.value,
                          }))
                        }
                        placeholder="Explain why this evidence is trustworthy or should be rejected..."
                        rows={3}
                        className="mb-4 w-full resize-y rounded-lg border border-white/10 bg-[#222] p-3 text-xs leading-5 text-white placeholder:text-white/25"
                      />

                      <div className="flex flex-wrap gap-3">
                        <button
                          disabled={reviewingEvidenceId === item.id}
                          onClick={() => submitEvidenceReview(item, "verified")}
                          className="rounded-lg bg-[#a5f36b] px-4 py-3 text-xs font-bold text-black transition hover:bg-[#c0ff91] disabled:opacity-40"
                        >
                          {reviewingEvidenceId === item.id
                            ? "Reviewing..."
                            : "✓ Verify evidence"}
                        </button>

                        <button
                          disabled={reviewingEvidenceId === item.id}
                          onClick={() => submitEvidenceReview(item, "rejected")}
                          className="rounded-lg border border-red-400/30 px-4 py-3 text-xs font-bold text-red-300 transition hover:bg-red-400/10 disabled:opacity-40"
                        >
                          ✕ Reject evidence
                        </button>
                      </div>

                      {reviewMessageByEvidence[item.id] && (
                        <p className="mt-4 text-xs leading-5 text-[#a5f36b]">
                          {reviewMessageByEvidence[item.id]}
                        </p>
                      )}
                    </div>
                  )}

                  {item.verificationNote && (
                    <div className="mt-5 rounded-lg border border-white/10 bg-white/[0.03] p-4">
                      <p className="font-mono text-[10px] tracking-wider text-[#a5f36b]">
                        REVIEW RATIONALE
                      </p>

                      <p className="mt-3 whitespace-pre-wrap text-xs leading-6 text-white/60">
                        {item.verificationNote}
                      </p>
                    </div>
                  )}
              </details>
            ))}

            {data.evidence.length === 0 && (
              <p className="p-8 text-xs text-white/40">
                No evidence records available.
              </p>
            )}
          </div>
        </section>

        {/* FOOTER */}
        <footer className="mt-8 flex flex-wrap justify-between gap-3 border-t border-black/10 py-6 font-mono text-[9px] tracking-wider text-black/35">
          <span>SYNAPSE / TRUST INFRASTRUCTURE</span>
          <span>HUMAN OVERSIGHT ENABLED</span>
          <span>PROTOTYPE 1.0 / 2026</span>
        </footer>
      </div>
    </main>
  );
}
