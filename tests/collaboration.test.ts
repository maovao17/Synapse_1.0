
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { prisma } from "../src/db/client.js";
import { registerAgent } from "../src/agents/registry.js";
import {
    createTask,
    assignAgent,
    submitContribution,
    completeTask,
} from "../src/tasks/collaboration.js";

describe("Task Collaboration", () => {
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

    async function createTestAgent(name: string) {
        return registerAgent({
            name,
            description: `${name} agent supporting collaboration security tests`,
            ownerId: "hackathon-user",
            capabilities: ["research", "analysis", "verification"],
            permissions: ["read"],
        });
    }

    async function createTestTask(title: string) {
        return createTask({
            title,
            description: "Test task for contribution authorization",
            createdBy: "hackathon-user",
        });
    }

    it("requires three agents and all contributions before task completion", async () => {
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

        expect(agents).toHaveLength(3);

        const [scout, analyst, sentinel] = agents;

        if (!scout || !analyst || !sentinel) {
            throw new Error("Failed to create all three test agents");
        }

        const task = await createTask({
            title: "Evaluate product launch",
            description: "Research and assess a proposed startup product launch",
            createdBy: "hackathon-user",
        });

        await assignAgent({
            taskId: task.id,
            agentId: scout.id,
            role: "research",
        });

        await assignAgent({
            taskId: task.id,
            agentId: analyst.id,
            role: "analysis",
        });

        await expect(completeTask(task.id)).rejects.toThrow(
            "Task requires at least three participating agents",
        );

        await assignAgent({
            taskId: task.id,
            agentId: sentinel.id,
            role: "verification",
        });

        await expect(completeTask(task.id)).rejects.toThrow(
            "All assigned agents must submit contributions first",
        );

        for (const agent of agents) {
            await submitContribution({
                taskId: task.id,
                agentId: agent.id,
                outputSummary: `${agent.name} completed their assigned task role`,
                evidenceType: "report",
                evidenceContent: `${agent.name} submitted supporting evidence for the product launch assessment`,
            });
        }

        const completed = await completeTask(task.id);

        expect(completed.status).toBe("completed");
    });

    it("rejects an agent that is not assigned to the task", async () => {
        const assignedAgent = await createTestAgent("AssignedAgent");
        const unassignedAgent = await createTestAgent("UnassignedAgent");
        const task = await createTestTask("Reject unassigned contribution");

        await assignAgent({
            taskId: task.id,
            agentId: assignedAgent.id,
            role: "research",
        });

        await expect(
            submitContribution({
                taskId: task.id,
                agentId: unassignedAgent.id,
                outputSummary: "Attempted contribution without task assignment",
                evidenceType: "report",
                evidenceContent: "This evidence should never be persisted",
            }),
        ).rejects.toThrow();

        const evidence = await prisma.evidence.findMany({
            where: { taskId: task.id },
        });

        expect(evidence).toHaveLength(0);
    });

    it("rejects contributions from inactive agents", async () => {
        const agent = await createTestAgent("InactiveAgent");
        const task = await createTestTask("Reject inactive contribution");

        await assignAgent({
            taskId: task.id,
            agentId: agent.id,
            role: "research",
        });

        await prisma.agent.update({
            where: { id: agent.id },
            data: { status: "inactive" },
        });

        await expect(
            submitContribution({
                taskId: task.id,
                agentId: agent.id,
                outputSummary: "Attempted contribution while inactive",
                evidenceType: "report",
                evidenceContent: "This evidence should never be persisted",
            }),
        ).rejects.toThrow();

        const evidence = await prisma.evidence.findMany({
            where: { taskId: task.id },
        });

        expect(evidence).toHaveLength(0);
    });

    it("rejects contributions after the task is completed", async () => {
        const agent = await createTestAgent("CompletedTaskAgent");
        const task = await createTestTask("Reject completed task contribution");

        await assignAgent({
            taskId: task.id,
            agentId: agent.id,
            role: "research",
        });

        await prisma.task.update({
            where: { id: task.id },
            data: { status: "completed" },
        });

        await expect(
            submitContribution({
                taskId: task.id,
                agentId: agent.id,
                outputSummary: "Attempted contribution after completion",
                evidenceType: "report",
                evidenceContent: "This evidence should never be persisted",
            }),
        ).rejects.toThrow();

        const evidence = await prisma.evidence.findMany({
            where: { taskId: task.id },
        });

        expect(evidence).toHaveLength(0);
    });

    it("prevents concurrent duplicate contributions from the same agent", async () => {
        const agent = await createTestAgent("ConcurrentAgent");
        const task = await createTestTask("Concurrent contribution test");

        await assignAgent({
            taskId: task.id,
            agentId: agent.id,
            role: "research",
        });

        const input = {
            taskId: task.id,
            agentId: agent.id,
            outputSummary: "Research completed with concurrent submission",
            evidenceType: "report",
            evidenceContent: "Evidence supporting the research findings",
        };

        const results = await Promise.allSettled([
            submitContribution(input),
            submitContribution(input),
        ]);

        const successfulSubmissions = results.filter(
            (result) => result.status === "fulfilled"
        );

        expect(successfulSubmissions).toHaveLength(1);

        const evidence = await prisma.evidence.findMany({
            where: {
                taskId: task.id,
                submittedByAgentId: agent.id,
            },
        });

        expect(evidence).toHaveLength(1);

        const participation = await prisma.taskParticipation.findUnique({
            where: {
                taskId_agentId: {
                    taskId: task.id,
                    agentId: agent.id,
                },
            },
        });

        expect(participation?.status).toBe("completed");
    });

});
