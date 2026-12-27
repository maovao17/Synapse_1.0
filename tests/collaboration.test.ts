import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { prisma } from "../src/db/client.js";
import { registerAgent } from "../src/agents/registry.js";
import {
  createTask,
  assignAgent,
  submitContribution,
  completeTask,
} from "../src/tasks/collaboration.js";

describe("Task Collaboration", () => {
  beforeAll(async () => {
    await prisma.auditLog.deleteMany();
    await prisma.evidence.deleteMany();
    await prisma.taskParticipation.deleteMany();
    await prisma.task.deleteMany();
    await prisma.agent.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("requires three agents and all contributions before task completion", async () => {
    const agents = await Promise.all(
      ["Scout", "Analyst", "Sentinel"].map((name) =>
        registerAgent({
          name,
          description: `${name} agent supporting collaborative tasks`,
          ownerId: "hackathon-user",
          capabilities: ["research", "analysis", "verification"],
          permissions: ["read"],
        }),
      ),
    );

    const task = await createTask({
      title: "Evaluate product launch",
      description: "Research and assess a proposed startup product launch",
      createdBy: "hackathon-user",
    });

    await assignAgent({
      taskId: task.id,
      agentId: agents[0].id,
      role: "research",
    });

    await assignAgent({
      taskId: task.id,
      agentId: agents[1].id,
      role: "analysis",
    });

    await expect(completeTask(task.id)).rejects.toThrow(
      "Task requires at least three participating agents",
    );

    await assignAgent({
      taskId: task.id,
      agentId: agents[2].id,
      role: "verification",
    });

    await expect(completeTask(task.id)).rejects.toThrow(
      "All assigned agents must submit contributions first",
    );

    for (const agent of agents) {
      await submitContribution({
        taskId: task.id,
        agentId: agent.id,
        outputSummary: `${agent.name} completed their assigned task role`,
        evidenceType: "report",
        evidenceContent: `${agent.name} submitted supporting evidence for the product launch assessment`,
      });
    }

    const completed = await completeTask(task.id);

    expect(completed.status).toBe("completed");
  });
});