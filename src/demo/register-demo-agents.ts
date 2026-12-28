import { registerAgent } from "../agents/registry.js";

const agents = [
  {
    name: "Synapse Scout",
    description: "Research agent that discovers useful information",
    ownerId: "human-demo",
    capabilities: ["research", "discovery"],
    permissions: ["read"],
  },
  {
    name: "Synapse Analyst",
    description: "Analysis agent specializing in evaluating research and business decisions",
    ownerId: "human-demo",
    capabilities: ["analysis"],
    permissions: ["read"],
  },
  {
    name: "Synapse Sentinel",
    description: "Verification agent specializing in checking evidence and identifying unsupported claims",
    ownerId: "human-demo",
    capabilities: ["verification"],
    permissions: ["read", "verify_evidence"],
  },
];

for (const agent of agents) {
  const existing = await import("../db/client.js").then(({ prisma }) =>
    prisma.agent.findFirst({
      where: { name: agent.name },
    }),
  );

  if (existing) {
    console.log(`Already registered: ${agent.name}`);
    continue;
  }

  const registered = await registerAgent(agent);
  console.log(`Registered: ${registered.name} (${registered.id})`);
}