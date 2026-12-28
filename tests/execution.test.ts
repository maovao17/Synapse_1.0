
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

  it("executes three agents sequentially, shares prior evidence, and persists contributions", async () => {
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

    const receivedContexts: Array<{
      agentName: string;
      priorContributions: Array<{
        agentId: string;
        agentName: string;
        role: string;
        outputSummary: string;
        evidenceContent: string;
        evidenceId: string;
      }>;
    }> = [];

    const result = await executeTask(task.id, async (context) => {
      executionOrder.push(context.agentName);

      receivedContexts.push({
        agentName: context.agentName,
        priorContributions: context.priorContributions,
      });

      return {
        outputSummary: `${context.agentName} completed its assigned role`,
        evidenceContent: `${context.agentName} produced test evidence for the product launch assessment`,
        evidenceType: "report",
      };
    });

    expect(executionOrder).toEqual(["Scout", "Analyst", "Sentinel"]);

    // Scout starts without previous contributions.
    expect(receivedContexts[0]!.priorContributions).toHaveLength(0);

    // Analyst receives Scout's summary and evidence.
    expect(receivedContexts[1]!.priorContributions).toHaveLength(1);

    expect(receivedContexts[1]!.priorContributions[0]).toMatchObject({
      agentName: "Scout",
      role: "research",
      outputSummary: "Scout completed its assigned role",
      evidenceContent:
        "Scout produced test evidence for the product launch assessment",
    });

    // Sentinel receives Scout's and Analyst's contributions.
    expect(receivedContexts[2]!.priorContributions).toHaveLength(2);

    expect(
      receivedContexts[2]!.priorContributions.map(
        (contribution) => contribution.agentName,
      ),
    ).toEqual(["Scout", "Analyst"]);

    expect(result.status).toBe("completed");
    expect(result.agentResults).toHaveLength(3);

    const evidence = await prisma.evidence.findMany({
      where: { taskId: task.id },
    });

    expect(evidence).toHaveLength(3);

    // Every handoff references persisted evidence.
    for (const contribution of result.agentResults) {
      expect(contribution.evidenceId).toBeTruthy();

      const savedEvidence = evidence.find(
        (item) => item.id === contribution.evidenceId,
      );

      expect(savedEvidence).toBeDefined();
      expect(savedEvidence?.content).toBe(contribution.evidenceContent);
    }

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
