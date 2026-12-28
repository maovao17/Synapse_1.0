import { prisma } from "../db/client.js";
import { assertAgentOwnership } from "./identity.js";

export async function assertTaskParticipation(
  agentId: string,
  taskId: string
) {
  const participation = await prisma.taskParticipation.findFirst({
    where: {
      agentId,
      taskId,
    },
    include: {
      task: true,
      agent: true,
    },
  });

  if (!participation) {
    throw new Error("Unauthorized: agent is not assigned to this task");
  }

  if (participation.agent.status !== "active") {
    throw new Error("Unauthorized: agent is not active");
  }

  return participation;
}

export async function assertCanSubmitContribution(
  agentId: string,
  taskId: string
) {
  const participation = await assertTaskParticipation(
    agentId,
    taskId
  );

  if (participation.status !== "assigned") {
    throw new Error(
      "Unauthorized: agent is not assigned or has already completed this task"
    );
  }

  if (participation.task.status !== "pending") {
    throw new Error("Unauthorized: task is not accepting contributions");
  }

  return participation;
}

export async function assertAgentPermission(
  agentId: string,
  requiredPermission: string
) {
  const agent = await prisma.agent.findUnique({
    where: { id: agentId },
    select: {
      id: true,
      name: true,
      status: true,
      permissionsJson: true,
    },
  });

  if (!agent) {
    throw new Error("Agent not found");
  }

  if (agent.status !== "active") {
    throw new Error("Unauthorized: agent is not active");
  }

  let permissions: string[];

  try {
    permissions = JSON.parse(agent.permissionsJson) as string[];
  } catch {
    throw new Error("Invalid agent permissions configuration");
  }

  if (!permissions.includes(requiredPermission)) {
    throw new Error(
      `Unauthorized: agent lacks required permission '${requiredPermission}'`
    );
  }

  return agent;
}

export async function assertOwnerAccess(
  agentId: string,
  ownerId: string
) {
  return assertAgentOwnership(agentId, ownerId);
}