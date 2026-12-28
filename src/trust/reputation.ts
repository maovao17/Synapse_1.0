
import { prisma } from "../db/client.js";

const BASE_REPUTATION = 50;
const MIN_REPUTATION = 0;
const MAX_REPUTATION = 100;

function clampScore(score: number): number {
  return Math.max(MIN_REPUTATION, Math.min(MAX_REPUTATION, score));
}

export async function getAgentReputation(agentId: string) {
  const agent = await prisma.agent.findUnique({
    where: { id: agentId },
  });

  if (!agent) {
    throw new Error("Agent not found");
  }

  const events = await prisma.trustEvent.findMany({
    where: { subjectAgentId: agentId },
    orderBy: { createdAt: "desc" },
    include: {
      evidence: true,
    },
  });

  const relatedAgentIds = [
    ...new Set(
      events
        .map((event) => event.actorAgentId)
        .filter((id): id is string => id !== null)
    ),
  ];

  const relatedAgents = await prisma.agent.findMany({
    where: {
      id: { in: relatedAgentIds },
    },
    select: {
      id: true,
      name: true,
    },
  });

  const agentMap = new Map(
    relatedAgents.map((relatedAgent) => [
      relatedAgent.id,
      relatedAgent.name,
    ])
  );

  const totalPositive = events
    .filter((event) => event.scoreDelta > 0)
    .reduce((sum, event) => sum + event.scoreDelta, 0);

  const totalNegative = events
    .filter((event) => event.scoreDelta < 0)
    .reduce((sum, event) => sum + event.scoreDelta, 0);

  const rawScore = BASE_REPUTATION + totalPositive + totalNegative;
  const reputation = clampScore(rawScore);

  return {
    agentId: agent.id,
    agentName: agent.name,
    reputation,
    baseReputation: BASE_REPUTATION,
    totalPositive,
    totalNegative,
    totalEvents: events.length,
    events: events.map((event) => ({
      id: event.id,
      eventType: event.eventType,
      scoreDelta: event.scoreDelta,
      rationale: event.rationale,
      createdAt: event.createdAt,
      verifier: event.actorAgentId
        ? {
            id: event.actorAgentId,
            name: agentMap.get(event.actorAgentId) ?? "Unknown agent",
          }
        : null,
      evidence: event.evidence
        ? {
            id: event.evidence.id,
            type: event.evidence.evidenceType,
            verified: event.evidence.verified,
          }
        : null,
    })),
  };
}

export async function getTrustGraph() {
  const agents = await prisma.agent.findMany({
    where: { status: "active" },
    select: {
      id: true,
      name: true,
      description: true,
    },
  });

  const trustEvents = await prisma.trustEvent.findMany({
    where: {
      actorAgentId: { not: null },
    },
    orderBy: { createdAt: "desc" },
  });

  const edgeMap = new Map<
    string,
    {
      source: string;
      target: string;
      positiveEvents: number;
      negativeEvents: number;
      netTrust: number;
      eventCount: number;
    }
  >();

  for (const event of trustEvents) {
    if (!event.actorAgentId) {
      continue;
    }

    const key = `${event.actorAgentId}->${event.subjectAgentId}`;

    const existing = edgeMap.get(key) ?? {
      source: event.actorAgentId,
      target: event.subjectAgentId,
      positiveEvents: 0,
      negativeEvents: 0,
      netTrust: 0,
      eventCount: 0,
    };

    if (event.scoreDelta > 0) {
      existing.positiveEvents += 1;
    }

    if (event.scoreDelta < 0) {
      existing.negativeEvents += 1;
    }

    existing.netTrust += event.scoreDelta;
    existing.eventCount += 1;

    edgeMap.set(key, existing);
  }

  return {
    nodes: agents,
    edges: Array.from(edgeMap.values()),
  };
}
