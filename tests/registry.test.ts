import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { prisma } from "../src/db/client.js";
import { registerAgent, getAgentById, discoverAgents } from "../src/agents/registry.js";

describe("Agent Registry", () => {
  beforeAll(async () => {
    await prisma.agent.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("registers and retrieves an agent", async () => {
    const agent = await registerAgent({
      name: "Scout",
      description: "Research agent that discovers useful information",
      ownerId: "hackathon-user",
      capabilities: ["research", "discovery"],
      permissions: ["read"],
    });

    expect(agent.id).toBeDefined();

    const retrieved = await getAgentById(agent.id);

    expect(retrieved?.name).toBe("Scout");
    expect(retrieved?.ownerId).toBe("hackathon-user");
  });

  it("discovers agents by capability", async () => {
    const agents = await discoverAgents("research");

    expect(agents.length).toBeGreaterThan(0);
    expect(agents.some((agent) => agent.name === "Scout")).toBe(true);
  });
});