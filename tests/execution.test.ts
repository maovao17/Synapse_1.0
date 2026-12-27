import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { prisma } from "../src/db/client.js";
import { registerAgent } from "../src/agents/registry.js";
import { createTask, assignAgent } from "../src/tasks/collaboration.js";
import { executeTask } from "../src/core/execution.js";

describe("Agent Execution Engine", () => {
  beforeAll(async () => {
    await prisma.auditLog.deleteMany();
    await prisma.trustEvent.deleteMany();
    await prisma.evidence.deleteMany();
    await prisma.taskParticipation.deleteMany();
    await prisma.task.deleteMany();
    await prisma.agent.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("executes three agents sequentially and persists their contributions", async () => {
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

    for (const [index, agent] of agents.entries()) {
      await assignAgent({
        taskId: task.id,
        agentId: agent.id,
        role: ["research", "analysis", "verification"][index]!,
      });
    }

    const executionOrder: string[] = [];

    const result = await executeTask(task.id, async (context) => {
      executionOrder.push(context.agentName);

      return {
        outputSummary: `${context.agentName} completed its assigned role`,
        evidenceContent: `${context.agentName} produced test evidence for the product launch assessment`,
        evidenceType: "report",
      };
    });

    expect(executionOrder).toEqual(["Scout", "Analyst", "Sentinel"]);
    expect(result.status).toBe("completed");
    expect(result.agentResults).toHaveLength(3);

    const evidence = await prisma.evidence.findMany({
      where: { taskId: task.id },
    });

    expect(evidence).toHaveLength(3);

    const participations = await prisma.taskParticipation.findMany({
      where: { taskId: task.id },
    });

    expect(participations.every((p) => p.status === "completed")).toBe(true);
  });

  it("does not complete a task when an agent worker fails", async () => {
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
      title: "Test worker failure",
      description: "Check that execution failures do not falsely complete tasks",
      createdBy: "hackathon-user",
    });

    for (const [index, agent] of agents.entries()) {
      await assignAgent({
        taskId: task.id,
        agentId: agent.id,
        role: ["research", "analysis", "verification"][index]!,
      });
    }

    await expect(
      executeTask(task.id, async () => {
        throw new Error("Mock worker failure");
      }),
    ).rejects.toThrow("Mock worker failure");

    const savedTask = await prisma.task.findUnique({
      where: { id: task.id },
    });

    expect(savedTask?.status).toBe("pending");
  });
});