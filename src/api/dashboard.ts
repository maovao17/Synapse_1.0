
import { Router } from "express";
import { prisma } from "../db/client.js";
import { getAgentReputation, getTrustGraph } from "../trust/reputation.js";
import { coordinateTask } from "../core/coordinator.js";
import { executeTask } from "../core/execution.js";
import { createOllamaWorker } from "../agents/ollama-worker.js";
import { verifyEvidence } from "../trust/verification.js";

const dashboardRouter = Router();

// GET /api/dashboard/overview
dashboardRouter.get("/overview", async (_req, res) => {
    try {
        const [
            agentCount,
            taskCount,
            completedTasks,
            evidenceCount,
            verifiedEvidence,
            pendingTasks,
        ] = await Promise.all([
            prisma.agent.count(),
            prisma.task.count(),
            prisma.task.count({ where: { status: "completed" } }),
            prisma.evidence.count(),
            prisma.evidence.count({ where: { verified: true } }),
            prisma.task.count({ where: { status: "pending" } }),
        ]);

        res.json({
            agents: agentCount,
            tasks: taskCount,
            completedTasks,
            pendingTasks,
            evidence: evidenceCount,
            verifiedEvidence,
            verificationRate:
                evidenceCount === 0
                    ? 0
                    : Math.round((verifiedEvidence / evidenceCount) * 100),
        });
    } catch (error) {
        console.error("Dashboard overview error:", error);
        res.status(500).json({ error: "Failed to load dashboard overview" });
    }
});

// GET /api/dashboard/agents
dashboardRouter.get("/agents", async (_req, res) => {
    try {
        const agents = await prisma.agent.findMany({
            orderBy: { createdAt: "desc" },
        });

        const result = await Promise.all(
            agents.map(async (agent) => {
                const reputation = await getAgentReputation(agent.id);

                return {
                    id: agent.id,
                    name: agent.name,
                    description: agent.description,
                    status: agent.status,
                    capabilities: JSON.parse(agent.capabilitiesJson),
                    permissions: JSON.parse(agent.permissionsJson),
                    reputation,
                    createdAt: agent.createdAt,
                };
            })
        );

        res.json(result);
    } catch (error) {
        console.error("Dashboard agents error:", error);
        res.status(500).json({ error: "Failed to load agents" });
    }
});

// GET /api/dashboard/tasks
dashboardRouter.get("/tasks", async (_req, res) => {
    try {
        const tasks = await prisma.task.findMany({
            include: {
                participations: {
                    include: { agent: true },
                },
                evidence: true,
            },
            orderBy: { createdAt: "desc" },
        });

        res.json(
            tasks.map((task) => ({
                id: task.id,
                title: task.title,
                description: task.description,
                status: task.status,
                createdAt: task.createdAt,
                agents: task.participations.map((participation) => ({
                    id: participation.agent.id,
                    name: participation.agent.name,
                    role: participation.role,
                    status: participation.status,
                    outputSummary: participation.outputSummary,
                })),
                evidenceCount: task.evidence.length,
                verifiedEvidenceCount: task.evidence.filter(
                    (item) => item.verified
                ).length,
            }))
        );
    } catch (error) {
        console.error("Dashboard tasks error:", error);
        res.status(500).json({ error: "Failed to load tasks" });
    }
});

// GET /api/dashboard/evidence

dashboardRouter.get("/evidence", async (_req, res) => {
    try {
        const evidence = await prisma.evidence.findMany({
            include: {
                task: true,
            },
            orderBy: { createdAt: "desc" },
        });

        const agentIds = [
            ...new Set(
                evidence
                    .map((item) => item.submittedByAgentId)
                    .filter((id): id is string => id !== null)
            ),
        ];

        const agents = await prisma.agent.findMany({
            where: {
                id: { in: agentIds },
            },
            select: {
                id: true,
                name: true,
            },
        });

        const agentMap = new Map(
            agents.map((agent) => [agent.id, agent])
        );

        res.json(
            evidence.map((item) => ({
                id: item.id,
                type: item.evidenceType,
                content: item.content,
                sourceRef: item.sourceRef,
                verified: item.verified,
                verificationNote: item.verificationNote,
                contentHash: item.contentHash,
                createdAt: item.createdAt,
                task: {
                    id: item.task.id,
                    title: item.task.title,
                },
                submittedBy: item.submittedByAgentId
                    ? agentMap.get(item.submittedByAgentId) ?? null
                    : null,
            }))
        );
    } catch (error) {
        console.error("Dashboard evidence error:", error);
        res.status(500).json({ error: "Failed to load evidence" });
    }
});

// GET /api/dashboard/trust-graph
dashboardRouter.get("/trust-graph", async (_req, res) => {
    try {
        const graph = await getTrustGraph();
        res.json(graph);
    } catch (error) {
        console.error("Dashboard trust graph error:", error);
        res.status(500).json({
            error: "Failed to load trust graph",
        });
    }
});

// POST /api/dashboard/run-collaboration
dashboardRouter.post("/run-collaboration", async (req, res) => {
    try {
        const { title, description, createdBy, requiredRoles } = req.body;

        // Discover agents and assign distinct capabilities
        const coordination = await coordinateTask({
            title,
            description,
            createdBy,
            requiredRoles,
        });

        // Execute agents sequentially using the real Ollama worker
        const result = await executeTask(
            coordination.task.id,
            createOllamaWorker(),
        );

        res.status(200).json({
            success: true,
            coordination,
            result,
        });
    } catch (error) {
        console.error("Collaboration execution error:", error);

        res.status(500).json({
            success: false,
            error:
                error instanceof Error
                    ? error.message
                    : "Failed to execute collaboration",
        });
    }

    // POST /api/dashboard/evidence/:id/review
    dashboardRouter.post("/evidence/:id/review", async (req, res) => {
        try {
            const { verifierAgentId, outcome, note } = req.body;

            const result = await verifyEvidence({
                evidenceId: String(req.params.id),
                verifierAgentId,
                outcome,
                note,
            });

            res.json({
                success: true,
                result,
            });
        } catch (error) {
            console.error("Evidence review error:", error);

            res.status(400).json({
                success: false,
                error:
                    error instanceof Error
                        ? error.message
                        : "Evidence review failed",
            });
        }
    });
});

export default dashboardRouter;