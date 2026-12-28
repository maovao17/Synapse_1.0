
"use client";

import { useEffect, useState } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  type Node,
  type Edge,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";

const API =
  process.env.NEXT_PUBLIC_API_URL ??
  "http://localhost:4000/api/dashboard";

type Agent = {
  id: string;
  name: string;
  description: string;
  status?: string;
  capabilities?: string[];
  reputation?: { score: number };
};

type GraphData = {
  nodes: {
    id: string;
    name: string;
    description?: string;
  }[];
  edges: {
    source?: string;
    target?: string;
    actorAgentId?: string;
    subjectAgentId?: string;
    netTrust?: number;
    eventCount?: number;
  }[];
};

export default function AgentNetwork() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [graph, setGraph] = useState<GraphData>({
    nodes: [],
    edges: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadNetwork() {
      try {
        setLoading(true);
        setError("");

        const [agentsRes, graphRes] = await Promise.all([
          fetch(`${API}/agents`),
          fetch(`${API}/trust-graph`),
        ]);

        if (!agentsRes.ok || !graphRes.ok) {
          throw new Error("Failed to load network data");
        }

        const agentsData = await agentsRes.json();
        const graphData = await graphRes.json();

        setAgents(
          Array.isArray(agentsData)
            ? agentsData
            : agentsData.agents ?? []
        );

        setGraph(graphData);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Network loading failed"
        );
      } finally {
        setLoading(false);
      }
    }

    loadNetwork();
  }, []);

  if (loading) {
    return <div className="network-state">Loading agent network...</div>;
  }

  if (error) {
    return <div className="network-state error">{error}</div>;
  }

  const graphNodes = graph.nodes ?? [];
  const graphEdges = graph.edges ?? [];

  const nodes: Node[] = graphNodes.map((agent, index) => {
    const angle = (index / Math.max(graphNodes.length, 1)) * 2 * Math.PI;
    const radius = 220;

    return {
      id: agent.id,
      position: {
        x: 300 + Math.cos(angle) * radius,
        y: 250 + Math.sin(angle) * radius,
      },
      data: {
        label: (
          <div className="agent-node">
            <div className="agent-node-icon">
              {agent.name.charAt(0).toUpperCase()}
            </div>
            <div className="agent-node-name">{agent.name}</div>
            <div className="agent-node-description">
              {agent.description ?? "Autonomous agent"}
            </div>
          </div>
        ),
      },
      style: {
        background: "#111827",
        color: "#e5e7eb",
        border: "1px solid #4f46e5",
        borderRadius: "14px",
        width: 190,
        padding: 12,
        boxShadow: "0 0 20px rgba(79,70,229,0.15)",
      },
    };
  });

  const edges: Edge[] = graphEdges.map((edge, index) => ({
    id: `edge-${index}`,
    source: edge.source ?? edge.actorAgentId ?? "",
    target: edge.target ?? edge.subjectAgentId ?? "",
    animated: true,
    label:
      edge.netTrust !== undefined
        ? `Trust ${edge.netTrust}`
        : `${edge.eventCount ?? 0} events`,
    style: {
      stroke:
        (edge.netTrust ?? 0) >= 0 ? "#10b981" : "#ef4444",
      strokeWidth: 2,
    },
    labelStyle: {
      fill: "#cbd5e1",
      fontSize: 12,
    },
  }));

  return (
    <div className="agent-network-container">
      <div className="agent-network-header">
        <div>
          <h3>Agent Trust Network</h3>
          <p>
            {nodes.length} agents · {edges.length} trust relationships
          </p>
        </div>
        <div className="network-live-indicator">
          <span />
          Live backend data
        </div>
      </div>

      {edges.length === 0 && (
        <div className="network-empty-notice">
          Agents are registered, but no trust relationships have been
          recorded yet. Relationships appear after evidence verification.
        </div>
      )}

      <div className="agent-network-canvas">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          fitView
          fitViewOptions={{ padding: 0.2 }}
          nodesDraggable
          proOptions={{ hideAttribution: true }}
        >
          <Background color="#374151" gap={24} />
          <Controls />
          <MiniMap
            nodeColor="#6366f1"
            maskColor="rgba(3,7,18,0.7)"
          />
        </ReactFlow>
      </div>
    </div>
  );
}
