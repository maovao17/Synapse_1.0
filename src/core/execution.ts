import { prisma } from "../db/client.js";
import {
  submitContribution,
  completeTask,
} from "../tasks/collaboration.js";

export type PriorContribution = {
  agentId: string;
  agentName: string;
  role: string;
  outputSummary: string;
  evidenceContent: string;
  evidenceId: string;
};

export type AgentExecutionContext = {
  taskId: string;
  taskTitle: string;
  taskDescription: string;
  agentId: string;
  agentName: string;
  agentDescription: string;
  role: string;
  capabilities: string[];
  priorContributions: PriorContribution[];
};

export type AgentOutput = {
  outputSummary: string;
  evidenceContent: string;
  evidenceType: string;
  sourceRef?: string;
};

export type AgentWorker = (
  context: AgentExecutionContext,
) => Promise<AgentOutput>;

export const executeTask = async (
  taskId: string,
  worker: AgentWorker,
) => {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: {
      participations: {
        include: {
          agent: true,
        },
        orderBy: {
          joinedAt: "asc",
        },
      },
    },
  });

  if (!task) {
    throw new Error(`Task not found: ${taskId}`);
  }

  if (task.status !== "pending") {
    throw new Error(`Task is not pending: ${task.status}`);
  }

  const results: PriorContribution[] = [];

  for (const participation of task.participations) {
    if (participation.status !== "assigned") {
      throw new Error(
        `Agent ${participation.agent.name} is not assigned`,
      );
    }

    const agent = participation.agent;

    const context: AgentExecutionContext = {
      taskId: task.id,
      taskTitle: task.title,
      taskDescription: task.description,
      agentId: agent.id,
      agentName: agent.name,
      agentDescription: agent.description,
      role: participation.role,
      capabilities: JSON.parse(agent.capabilitiesJson),
      priorContributions: [...results],
    };

    const output = await worker(context);

    const contribution = await submitContribution({
      taskId: task.id,
      agentId: agent.id,
      outputSummary: output.outputSummary,
      evidenceContent: output.evidenceContent,
      evidenceType: output.evidenceType,
      sourceRef: output.sourceRef,
    });

    results.push({
      agentId: agent.id,
      agentName: agent.name,
      role: participation.role,
      outputSummary: output.outputSummary,
      evidenceContent: output.evidenceContent,
      evidenceId: contribution.evidence.id,
    });
  }

  await completeTask(task.id);

  return {
    taskId: task.id,
    status: "completed",
    agentResults: results,
  };
};