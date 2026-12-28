import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { prisma } from "../src/db/client.js";
import { registerAgent } from "../src/agents/registry.js";
import { createTask, assignAgent } from "../src/tasks/collaboration.js";
import {
  assertTaskParticipation,
  assertCanSubmitContribution,
  assertAgentPermission,
  assertOwnerAccess,
} from "../src/security/authorization.js";

describe("Authorization Security", () => {
  let agentId: string;
  let ownerId: string;
  let otherAgentId: string;
  let inactiveAgentId: string;
  let taskId: string;
  let unassignedTaskId: string;

  beforeAll(async () => {
    await prisma.auditLog.deleteMany();
    await prisma.trustEvent.deleteMany();
    await prisma.evidence.deleteMany();
    await prisma.taskParticipation.deleteMany();
    await prisma.task.deleteMany();
    await prisma.agent.deleteMany();

    ownerId = "authorization-owner";

    const agent = await registerAgent({
      name: "Authorization Agent",
      description: "Agent used for authorization testing.",
      ownerId,
      capabilities: ["research"],
      permissions: ["read", "contribute"],
    });

    const otherAgent = await registerAgent({
      name: "Other Authorization Agent",
      description: "Unassigned agent for authorization tests.",
      ownerId: "other-owner",
      capabilities: ["analysis"],
      permissions: [],
    });

    const inactiveAgent = await registerAgent({
      name: "Inactive Authorization Agent",
      description: "Inactive agent for authorization testing.",
      ownerId: "inactive-owner",
      capabilities: ["verification"],
      permissions: ["read"],
    });

    agentId = agent.id;
    otherAgentId = otherAgent.id;
    inactiveAgentId = inactiveAgent.id;

    await prisma.agent.update({
      where: { id: inactiveAgentId },
      data: { status: "inactive" },
    });

    const task = await createTask({
      title: "Authorization Test Task",
      description: "Task used for access control testing.",
      createdBy: ownerId,
    });

    taskId = task.id;

    await assignAgent({
      taskId,
      agentId,
      role: "researcher",
    });

    const unassignedTask = await createTask({
      title: "Unassigned Test Task",
      description: "Task without agent participation.",
      createdBy: ownerId,
    });

    unassignedTaskId = unassignedTask.id;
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

  it("allows assigned agents to access their tasks", async () => {
    const participation = await assertTaskParticipation(
      agentId,
      taskId
    );

    expect(participation.agentId).toBe(agentId);
    expect(participation.taskId).toBe(taskId);
  });

  it("rejects agents not assigned to a task", async () => {
    await expect(
      assertTaskParticipation(otherAgentId, taskId)
    ).rejects.toThrow("Unauthorized");
  });

  it("rejects agents without task participation", async () => {
    await expect(
      assertTaskParticipation(agentId, unassignedTaskId)
    ).rejects.toThrow("Unauthorized");
  });

  it("allows assigned agents to submit contributions", async () => {
    const participation = await assertCanSubmitContribution(
      agentId,
      taskId
    );

    expect(participation.status).toBe("assigned");
    expect(participation.task.status).toBe("pending");
  });

  it("rejects contributions from unassigned agents", async () => {
    await expect(
      assertCanSubmitContribution(otherAgentId, taskId)
    ).rejects.toThrow("Unauthorized");
  });

  it("rejects contributions to completed tasks", async () => {
    await prisma.task.update({
      where: { id: taskId },
      data: { status: "completed" },
    });

    await expect(
      assertCanSubmitContribution(agentId, taskId)
    ).rejects.toThrow("task is not accepting contributions");

    await prisma.task.update({
      where: { id: taskId },
      data: { status: "pending" },
    });
  });

  it("allows agents with the required permission", async () => {
    const agent = await assertAgentPermission(
      agentId,
      "contribute"
    );

    expect(agent.id).toBe(agentId);
  });

  it("rejects agents without the required permission", async () => {
    await expect(
      assertAgentPermission(otherAgentId, "contribute")
    ).rejects.toThrow("lacks required permission");
  });

  it("rejects inactive agents", async () => {
    await expect(
      assertAgentPermission(inactiveAgentId, "read")
    ).rejects.toThrow("agent is not active");
  });

  it("allows the registered owner", async () => {
    const agent = await assertOwnerAccess(agentId, ownerId);

    expect(agent.id).toBe(agentId);
    expect(agent.ownerId).toBe(ownerId);
  });

  it("rejects unauthorized owners", async () => {
    await expect(
      assertOwnerAccess(agentId, "unauthorized-owner")
    ).rejects.toThrow("owner mismatch");
  });
});