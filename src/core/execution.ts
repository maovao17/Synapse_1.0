import { z } from "zod";
import { prisma } from "../db/client.js";
import { submitContribution, completeTask } from "../tasks/collaboration.js";

const AgentOutputSchema = z.object({
  outputSummary: z.string().min(10).max(5000),
  evidenceContent: z.string().min(10).max(10000),
  evidenceType: z.string().min(2).max(50).default("report"),
  sourceRef: z.string().optional(),
});

export type AgentOutput = z.infer<typeof AgentOutputSchema>;

export type AgentExecutionContext = {
  taskId: string;
  taskTitle: string;
  taskDescription: string;
  agentId: string;
  agentName: string;
  agentDescription: string;
  role: string;
  capabilities: string[];
};

export type AgentWorker = (
  context: AgentExecutionContext,
) => Promise<AgentOutput>;

export async function executeTask(
  taskId: string,
  worker: AgentWorker,
) {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: {
      participations: {
        include: {
          agent: true,
        },
      },
    },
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

  const results = [];

  for (const participation of task.participations) {
    if (participation.status !== "assigned") {
      throw new Error(
        `Agent ${participation.agent.name} is not in assigned state`,
      );
    }

    const context: AgentExecutionContext = {
      taskId: task.id,
      taskTitle: task.title,
      taskDescription: task.description,
      agentId: participation.agent.id,
      agentName: participation.agent.name,
      agentDescription: participation.agent.description,
      role: participation.role,
      capabilities: JSON.parse(
        participation.agent.capabilitiesJson,
      ) as string[],
    };

    const rawOutput = await worker(context);
    const output = AgentOutputSchema.parse(rawOutput);

    const contribution = await submitContribution({
      taskId: task.id,
      agentId: participation.agent.id,
      outputSummary: output.outputSummary,
      evidenceType: output.evidenceType,
      evidenceContent: output.evidenceContent,
      ...(output.sourceRef !== undefined
        ? { sourceRef: output.sourceRef }
        : {}),
    });

    results.push({
      agentId: participation.agent.id,
      agentName: participation.agent.name,
      role: participation.role,
      evidenceId: contribution.evidence.id,
      outputSummary: contribution.participation.outputSummary,
    });
  }

  const completedTask = await completeTask(task.id);

  return {
    taskId: completedTask.id,
    status: completedTask.status,
    agentResults: results,
  };
}
