
import { prisma } from "../db/client.js";
import { z } from "zod";
import { calculateEvidenceHash } from "../security/integrity.js";
import { assertCanSubmitContribution } from "../security/authorization.js";

const CreateTaskSchema = z.object({
  title: z.string().min(3).max(100),
  description: z.string().min(10).max(1000),
  createdBy: z.string().min(1),
});

const AssignAgentSchema = z.object({
  taskId: z.string().min(1),
  agentId: z.string().min(1),
  role: z.string().min(2).max(50),
});

const ContributionSchema = z.object({
  taskId: z.string().min(1),
  agentId: z.string().min(1),
  outputSummary: z.string().min(10).max(5000),
  evidenceType: z.string().min(2).max(50),
  evidenceContent: z.string().min(10).max(10000),
  sourceRef: z.string().optional(),
});

export async function createTask(input: z.infer<typeof CreateTaskSchema>) {
  const validated = CreateTaskSchema.parse(input);

  return prisma.task.create({
    data: {
      title: validated.title,
      description: validated.description,
      createdBy: validated.createdBy,
    },
  });
}



export async function assignAgent(input: z.infer<typeof AssignAgentSchema>) {
  const validated = AssignAgentSchema.parse(input);

  const agent = await prisma.agent.findUnique({
    where: { id: validated.agentId },
  });

  if (!agent || agent.status !== "active") {
    throw new Error("Agent not found or inactive");
  }

  const task = await prisma.task.findUnique({
    where: { id: validated.taskId },
  });

  if (!task || task.status !== "pending") {
    throw new Error("Task not found or not accepting assignments");
  }

  return prisma.taskParticipation.create({
    data: {
      taskId: validated.taskId,
      agentId: validated.agentId,
      role: validated.role,
    },
  });
}

export async function submitContribution(
  input: z.infer<typeof ContributionSchema>,
) {
  const validated = ContributionSchema.parse(input);

  await assertCanSubmitContribution(
    validated.agentId,
    validated.taskId
  );

  const contentHash = calculateEvidenceHash(validated.evidenceContent);

  return prisma.$transaction(async (tx) => {
    // Atomically claim the participation.
    // Only one concurrent request can transition assigned -> completed.
    const claim = await tx.taskParticipation.updateMany({
      where: {
        taskId: validated.taskId,
        agentId: validated.agentId,
        status: "assigned",
        task: {
          status: "pending",
        },
        agent: {
          status: "active",
        },
      },
      data: {
        status: "completed",
        outputSummary: validated.outputSummary,
        completedAt: new Date(),
      },
    });

    if (claim.count !== 1) {
      throw new Error(
        "Unauthorized: agent is not assigned, task is not pending, or contribution was already submitted"
      );
    }

    const participation = await tx.taskParticipation.findUniqueOrThrow({
      where: {
        taskId_agentId: {
          taskId: validated.taskId,
          agentId: validated.agentId,
        },
      },
    });

    const evidence = await tx.evidence.create({
      data: {
        taskId: validated.taskId,
        submittedByAgentId: validated.agentId,
        evidenceType: validated.evidenceType,
        content: validated.evidenceContent,
        contentHash,
        ...(validated.sourceRef !== undefined
          ? { sourceRef: validated.sourceRef }
          : {}),
      },
    });

    await tx.auditLog.create({
      data: {
        actorAgentId: validated.agentId,
        action: "contribution_submitted",
        entityType: "task",
        entityId: validated.taskId,
        detailsJson: JSON.stringify({
          evidenceId: evidence.id,
          participationId: participation.id,
          contentHash,
        }),
      },
    });

    return {
      participation,
      evidence,
    };
  });
}


export async function completeTask(taskId: string) {
  return prisma.$transaction(async (tx) => {
    const task = await tx.task.findUnique({
      where: { id: taskId },
      include: { participations: true },
    });

    if (!task) {
      throw new Error("Task not found");
    }

    if (task.status !== "pending") {
      throw new Error("Task is not pending");
    }

    if (task.participations.length < 3) {
      throw new Error("Task requires at least three participating agents");
    }

    const incomplete = task.participations.filter(
      (participation) => participation.status !== "completed",
    );

    if (incomplete.length > 0) {
      throw new Error("All assigned agents must submit contributions first");
    }

    const result = await tx.task.updateMany({
      where: {
        id: taskId,
        status: "pending",
      },
      data: {
        status: "completed",
      },
    });

    if (result.count !== 1) {
      throw new Error("Task is not pending or has already been completed");
    }

    return tx.task.findUniqueOrThrow({
      where: { id: taskId },
    });
  });
}

