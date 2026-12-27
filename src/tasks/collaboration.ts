import { prisma } from "../db/client.js";
import { z } from "zod";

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

  const participation = await prisma.taskParticipation.findUnique({
    where: {
      taskId_agentId: {
        taskId: validated.taskId,
        agentId: validated.agentId,
      },
    },
  });

  if (!participation || participation.status !== "assigned") {
    throw new Error("Agent is not assigned to this task or already submitted");
  }

  return prisma.$transaction(async (tx) => {
    const evidence = await tx.evidence.create({
      data: {
        taskId: validated.taskId,
        submittedByAgentId: validated.agentId,
        evidenceType: validated.evidenceType,
        content: validated.evidenceContent,
        ...(validated.sourceRef !== undefined
          ? { sourceRef: validated.sourceRef }
          : {}),
      },
    });

    const updatedParticipation = await tx.taskParticipation.update({
      where: {
        id: participation.id,
      },
      data: {
        status: "completed",
        outputSummary: validated.outputSummary,
        completedAt: new Date(),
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
        }),
      },
    });

    return {
      participation: updatedParticipation,
      evidence,
    };
  });
}

export async function completeTask(taskId: string) {
  const task = await prisma.task.findUnique({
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

  return prisma.task.update({
    where: { id: taskId },
    data: { status: "completed" },
  });
}