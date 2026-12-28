import { z } from "zod";
import { discoverAgents } from "../agents/registry.js";
import { prisma } from "../db/client.js";
import { assignAgent, createTask } from "../tasks/collaboration.js";

const CoordinationRequestSchema = z.object({
  title: z.string().min(3).max(100),
  description: z.string().min(10).max(1000),
  createdBy: z.string().min(1),
  requiredRoles: z
    .array(
      z.object({
        role: z.string().min(2).max(50),
        capability: z.string().min(1),
      }),
    )
    .min(3)
    .max(10),
});

export type CoordinationRequest = z.infer<
  typeof CoordinationRequestSchema
>;

export async function coordinateTask(input: CoordinationRequest) {
  const request = CoordinationRequestSchema.parse(input);

  const availableAgents = await Promise.all(
    request.requiredRoles.map(async (requirement) => ({
      requirement,
      agents: await discoverAgents(requirement.capability),
    })),
  );

  console.log(
    "COORDINATION DEBUG:",
    JSON.stringify(
      availableAgents.map(({ requirement, agents }) => ({
        capability: requirement.capability,
        candidates: agents.map((agent) => ({
          id: agent.id,
          name: agent.name,
          status: agent.status,
          capabilities: JSON.parse(agent.capabilitiesJson),
        })),
      })),
      null,
      2,
    ),
  );

  const selected: Array<{
    agentId: string;
    agentName: string;
    role: string;
    matchedCapability: string;
    reason: string;
  }> = [];

  const usedAgentIds = new Set<string>();

  for (const { requirement, agents } of availableAgents) {
    const candidate = agents.find(
      (agent) => !usedAgentIds.has(agent.id),
    );

    if (!candidate) {
      throw new Error(
        `No distinct active agent available for capability: ${requirement.capability}`,
      );
    }

    usedAgentIds.add(candidate.id);

    selected.push({
      agentId: candidate.id,
      agentName: candidate.name,
      role: requirement.role,
      matchedCapability: requirement.capability,
      reason: `Selected because the agent is active and registered with the "${requirement.capability}" capability.`,
    });
  }

  const task = await createTask({
    title: request.title,
    description: request.description,
    createdBy: request.createdBy,
  });

  try {
    const assignments = await Promise.all(
      selected.map(async (selection) => {
        const assignment = await assignAgent({
          taskId: task.id,
          agentId: selection.agentId,
          role: selection.role,
        });

        return {
          participationId: assignment.id,
          ...selection,
        };
      }),
    );

    return {
      task,
      status: "ready_for_execution" as const,
      assignments,
    };
  } catch (error) {
    await prisma.task.deleteMany({
      where: { id: task.id },
    });

    throw error;
  }
}
