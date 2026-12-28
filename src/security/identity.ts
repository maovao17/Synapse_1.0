import { z } from "zod";
import { prisma } from "../db/client.js";

const AgentIdentitySchema = z.object({
  agentId: z.string().min(1, "Agent ID is required"),
  ownerId: z.string().min(1, "Owner ID is required"),
});

export type AgentIdentityInput = z.infer<typeof AgentIdentitySchema>;

export async function validateAgentIdentity(input: AgentIdentityInput) {
  const parsed = AgentIdentitySchema.safeParse(input);

  if (!parsed.success) {
    throw new Error("Invalid agent identity input");
  }

  const { agentId, ownerId } = parsed.data;

  const agent = await prisma.agent.findUnique({
    where: { id: agentId },
    select: {
      id: true,
      name: true,
      ownerId: true,
      status: true,
      permissionsJson: true,
      capabilitiesJson: true,
    },
  });

  if (!agent) {
    throw new Error("Agent not found");
  }

  if (agent.ownerId !== ownerId) {
    throw new Error("Agent identity verification failed: owner mismatch");
  }

  if (agent.status !== "active") {
    throw new Error("Agent is not active");
  }

  return {
    verified: true,
    agent: {
      id: agent.id,
      name: agent.name,
      ownerId: agent.ownerId,
      status: agent.status,
      permissions: JSON.parse(agent.permissionsJson) as string[],
      capabilities: JSON.parse(agent.capabilitiesJson) as string[],
    },
  };
}

export async function assertAgentOwnership(
  agentId: string,
  ownerId: string
) {
  const identity = await validateAgentIdentity({
    agentId,
    ownerId,
  });

  return identity.agent;
}