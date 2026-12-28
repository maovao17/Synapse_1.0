import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { prisma } from "../src/db/client.js";
import { registerAgent } from "../src/agents/registry.js";
import {
  validateAgentIdentity,
  assertAgentOwnership,
} from "../src/security/identity.js";

describe("Agent Identity Security", () => {
  let activeAgentId: string;
  let activeOwnerId: string;
  let inactiveAgentId: string;
  let inactiveOwnerId: string;

  beforeAll(async () => {
    await prisma.auditLog.deleteMany();
    await prisma.trustEvent.deleteMany();
    await prisma.evidence.deleteMany();
    await prisma.taskParticipation.deleteMany();
    await prisma.task.deleteMany();
    await prisma.agent.deleteMany();

    activeOwnerId = "identity-test-owner";

    const activeAgent = await registerAgent({
      name: "Identity Test Agent",
      description: "Agent for identity security testing.",
      ownerId: activeOwnerId,
      capabilities: ["research"],
      permissions: ["read"],
    });

    activeAgentId = activeAgent.id;

    inactiveOwnerId = "inactive-test-owner";

    const inactiveAgent = await registerAgent({
      name: "Inactive Test Agent",
      description: "Agent for inactive identity testing.",
      ownerId: inactiveOwnerId,
      capabilities: ["analysis"],
      permissions: [],
    });

    inactiveAgentId = inactiveAgent.id;

    await prisma.agent.update({
      where: { id: inactiveAgentId },
      data: { status: "inactive" },
    });
  });

  afterAll(async () => {
    await prisma.auditLog.deleteMany();
    await prisma.trustEvent.deleteMany();
    await prisma.evidence.deleteMany();
    await prisma.taskParticipation.deleteMany();
    await prisma.task.deleteMany();
    await prisma.agent.deleteMany();
    await prisma.$disconnect();
  });

  it("accepts a valid agent identity and owner", async () => {
    const result = await validateAgentIdentity({
      agentId: activeAgentId,
      ownerId: activeOwnerId,
    });

    expect(result.verified).toBe(true);
    expect(result.agent.id).toBe(activeAgentId);
    expect(result.agent.ownerId).toBe(activeOwnerId);
    expect(result.agent.status).toBe("active");
  });

  it("rejects an incorrect owner attempting impersonation", async () => {
    await expect(
      validateAgentIdentity({
        agentId: activeAgentId,
        ownerId: "attacker-owner",
      })
    ).rejects.toThrow("owner mismatch");
  });

  it("rejects a nonexistent agent ID", async () => {
    await expect(
      validateAgentIdentity({
        agentId: "nonexistent-agent",
        ownerId: activeOwnerId,
      })
    ).rejects.toThrow("Agent not found");
  });

  it("rejects inactive agents", async () => {
    await expect(
      validateAgentIdentity({
        agentId: inactiveAgentId,
        ownerId: inactiveOwnerId,
      })
    ).rejects.toThrow("Agent is not active");
  });

  it("rejects missing agent ID", async () => {
    await expect(
      validateAgentIdentity({
        agentId: "",
        ownerId: activeOwnerId,
      })
    ).rejects.toThrow("Invalid agent identity input");
  });

  it("rejects missing owner ID", async () => {
    await expect(
      validateAgentIdentity({
        agentId: activeAgentId,
        ownerId: "",
      })
    ).rejects.toThrow("Invalid agent identity input");
  });

  it("assertAgentOwnership returns the verified agent", async () => {
    const agent = await assertAgentOwnership(
      activeAgentId,
      activeOwnerId
    );

    expect(agent.id).toBe(activeAgentId);
    expect(agent.name).toBe("Identity Test Agent");
  });

  it("assertAgentOwnership rejects unauthorized owners", async () => {
    await expect(
      assertAgentOwnership(activeAgentId, "unauthorized-owner")
    ).rejects.toThrow("owner mismatch");
  });
});