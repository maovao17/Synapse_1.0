import { prisma } from "../db/client.js";
import { z } from "zod";

const RegisterAgentSchema = z.object({
  name: z.string().min(2).max(50),
  description: z.string().min(10).max(500),
  ownerId: z.string().min(1),
  capabilities: z.array(z.string().min(1)).min(1),
  permissions: z.array(z.string().min(1)).default([]),
});

export type RegisterAgentInput = z.infer<typeof RegisterAgentSchema>;

export async function registerAgent(input: RegisterAgentInput) {
  const validated = RegisterAgentSchema.parse(input);

  return prisma.agent.create({
    data: {
      name: validated.name,
      description: validated.description,
      ownerId: validated.ownerId,
      capabilitiesJson: JSON.stringify(validated.capabilities),
      permissionsJson: JSON.stringify(validated.permissions),
    },
  });
}

export async function getAgentById(id: string) {
  return prisma.agent.findUnique({
    where: { id },
  });
}

export async function discoverAgents(capability: string) {
  const agents = await prisma.agent.findMany({
    where: {
      status: "active",
    },
  });

  return agents.filter((agent) => {
    const capabilities: string[] = JSON.parse(agent.capabilitiesJson);
    return capabilities.includes(capability);
  });
}