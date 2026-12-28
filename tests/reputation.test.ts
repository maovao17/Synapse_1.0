import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { prisma } from "../src/db/client.js";
import { registerAgent } from "../src/agents/registry.js";
import {
    getAgentReputation,
    getTrustGraph,
} from "../src/trust/reputation.js";

describe("Reputation and Trust Graph", () => {
    let scoutId: string;
    let analystId: string;
    let sentinelId: string;

    beforeAll(async () => {
        await prisma.auditLog.deleteMany();
        await prisma.trustEvent.deleteMany();
        await prisma.evidence.deleteMany();
        await prisma.taskParticipation.deleteMany();
        await prisma.task.deleteMany();
        await prisma.agent.deleteMany();

        const scout = await registerAgent({
            name: "Reputation Scout",
            description: "Agent used to test reputation scoring.",
            ownerId: "test-owner",
            capabilities: ["research"],
            permissions: [],
        });

        const analyst = await registerAgent({
            name: "Reputation Analyst",
            description: "Agent used to test positive trust events.",
            ownerId: "test-owner",
            capabilities: ["analysis"],
            permissions: [],
        });

        const sentinel = await registerAgent({
            name: "Reputation Sentinel",
            description: "Agent used to test negative trust events.",
            ownerId: "test-owner",
            capabilities: ["verification"],
            permissions: [],
        });

        scoutId = scout.id;
        analystId = analyst.id;
        sentinelId = sentinel.id;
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

    it("starts an agent at the base reputation of 50", async () => {
        const reputation = await getAgentReputation(scoutId);

        expect(reputation.reputation).toBe(50);
        expect(reputation.baseReputation).toBe(50);
        expect(reputation.totalEvents).toBe(0);
    });

    it("increases reputation after a positive trust event", async () => {
        await prisma.trustEvent.create({
            data: {
                subjectAgentId: scoutId,
                actorAgentId: analystId,
                eventType: "evidence_verified",
                scoreDelta: 1,
                rationale: "Evidence was verified successfully.",
            },
        });

        const reputation = await getAgentReputation(scoutId);

        expect(reputation.reputation).toBe(51);
        expect(reputation.totalPositive).toBe(1);
        expect(reputation.totalNegative).toBe(0);
    });

    it("decreases reputation after a negative trust event", async () => {
        await prisma.trustEvent.create({
            data: {
                subjectAgentId: scoutId,
                actorAgentId: sentinelId,
                eventType: "evidence_rejected",
                scoreDelta: -1,
                rationale: "Evidence was rejected.",
            },
        });

        const reputation = await getAgentReputation(scoutId);

        expect(reputation.reputation).toBe(50);
        expect(reputation.totalPositive).toBe(1);
        expect(reputation.totalNegative).toBe(-1);
    });

    it("provides a transparent event breakdown", async () => {
        const reputation = await getAgentReputation(scoutId);

        expect(reputation.events).toHaveLength(2);

        expect(
            reputation.events.some(
                (event) => event.eventType === "evidence_verified"
            )
        ).toBe(true);

        expect(
            reputation.events.some(
                (event) => event.eventType === "evidence_rejected"
            )
        ).toBe(true);

        expect(reputation.events[0]?.rationale).toBeTruthy();
        expect(reputation.events[0]?.verifier).not.toBeNull();
    });

    it("clamps reputation to a maximum of 100", async () => {
        for (let i = 0; i < 60; i++) {
            await prisma.trustEvent.create({
                data: {
                    subjectAgentId: analystId,
                    actorAgentId: sentinelId,
                    eventType: "evidence_verified",
                    scoreDelta: 1,
                    rationale: "Positive test event.",
                },
            });
        }

        const reputation = await getAgentReputation(analystId);

        expect(reputation.reputation).toBe(100);
    });

    it("clamps reputation to a minimum of 0", async () => {
        for (let i = 0; i < 60; i++) {
            await prisma.trustEvent.create({
                data: {
                    subjectAgentId: sentinelId,
                    actorAgentId: analystId,
                    eventType: "evidence_rejected",
                    scoreDelta: -1,
                    rationale: "Negative test event.",
                },
            });
        }

        const reputation = await getAgentReputation(sentinelId);

        expect(reputation.reputation).toBe(0);
    });

    it("builds trust graph edges from verifier to reviewed agent", async () => {
        const graph = await getTrustGraph();

        const edge = graph.edges.find(
            (item) =>
                item.source === analystId &&
                item.target === scoutId
        );

        expect(edge).toBeDefined();
        expect(edge?.positiveEvents).toBe(1);
        expect(edge?.netTrust).toBe(1);
        expect(edge?.eventCount).toBe(1);

        expect(graph.nodes.some((node) => node.id === scoutId)).toBe(true);
        expect(graph.nodes.some((node) => node.id === analystId)).toBe(true);
    });

    it("throws when reputation is requested for a missing agent", async () => {
        await expect(
            getAgentReputation("missing-agent-id")
        ).rejects.toThrow("Agent not found");
    });
});