import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { prisma } from "../src/db/client.js";
import { registerAgent } from "../src/agents/registry.js";
import { coordinateTask } from "../src/core/coordinator.js";

describe("Task Coordinator", () => {
  beforeAll(async () => {
    await prisma.auditLog.deleteMany();
    await prisma.trustEvent.deleteMany();
    await prisma.evidence.deleteMany();
    await prisma.taskParticipation.deleteMany();
    await prisma.task.deleteMany();
    await prisma.agent.deleteMany();

    await registerAgent({
      name: "Scout",
      description: "Research agent for discovering and gathering information",
      ownerId: "hackathon-user",
      capabilities: ["research"],
      permissions: ["read"],
    });

    await registerAgent({
      name: "Analyst",
      description: "Analysis agent for evaluating data and findings",
      ownerId: "hackathon-user",
      capabilities: ["analysis"],
      permissions: ["read"],
    });

    await registerAgent({
      name: "Sentinel",
      description: "Verification agent for checking evidence and results",
      ownerId: "hackathon-user",
      capabilities: ["verification"],
      permissions: ["read"],
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("discovers and assigns three distinct agents based on capabilities", async () => {
    const result = await coordinateTask({
      title: "Evaluate product launch",
      description: "Research and assess a proposed startup product launch",
      createdBy: "hackathon-user",
      requiredRoles: [
        { role: "research", capability: "research" },
        { role: "analysis", capability: "analysis" },
        { role: "verification", capability: "verification" },
      ],
    });

    expect(result.status).toBe("ready_for_execution");
    expect(result.assignments).toHaveLength(3);

    expect(result.assignments.map((a) => a.agentName)).toEqual([
      "Scout",
      "Analyst",
      "Sentinel",
    ]);

    expect(new Set(result.assignments.map((a) => a.agentId)).size).toBe(3);

    expect(result.assignments[0]?.matchedCapability).toBe("research");
    expect(result.assignments[1]?.matchedCapability).toBe("analysis");
    expect(result.assignments[2]?.matchedCapability).toBe("verification");

    expect(result.assignments.every((a) => a.reason.length > 0)).toBe(true);
  });

  it("rejects coordination when a required capability has no available agent", async () => {
    await expect(
      coordinateTask({
        title: "Missing agent test",
        description: "Check what happens when a required agent is unavailable",
        createdBy: "hackathon-user",
        requiredRoles: [
          { role: "research", capability: "research" },
          { role: "analysis", capability: "analysis" },
          { role: "security", capability: "security" },
        ],
      }),
    ).rejects.toThrow(
      "No distinct active agent available for capability: security",
    );

    const task = await prisma.task.findFirst({
      where: { title: "Missing agent test" },
    });

    expect(task).toBeNull();
  });
});
