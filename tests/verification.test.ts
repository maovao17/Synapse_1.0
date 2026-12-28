
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { prisma } from "../src/db/client.js";
import { registerAgent } from "../src/agents/registry.js";
import {
  createTask,
  assignAgent,
  submitContribution,
} from "../src/tasks/collaboration.js";
import { verifyEvidence } from "../src/trust/verification.js";

describe("Evidence verification and trust", () => {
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

  async function createEvidencePair() {
    const submitter = await registerAgent({
      name: "Submitter Agent",
      description: "Agent that submits evidence for review",
      ownerId: "owner-1",
      capabilities: ["research"],
      permissions: [],
    });

    const verifier = await registerAgent({
      name: "Verifier Agent",
      description: "Agent that independently reviews submitted evidence",
      ownerId: "owner-2",
      capabilities: ["verification"],
      permissions: ["verify_evidence"],
    });

    const task = await createTask({
      title: "Research task",
      description: "Collect and submit useful research evidence",
      createdBy: "human-owner",
    });

    await assignAgent({
      taskId: task.id,
      agentId: submitter.id,
      role: "researcher",
    });

    await assignAgent({
      taskId: task.id,
      agentId: verifier.id,
      role: "verification",
    });

    const contribution = await submitContribution({
      taskId: task.id,
      agentId: submitter.id,
      outputSummary: "Research completed with supporting evidence",
      evidenceType: "report",
      evidenceContent: "Evidence content supporting the research findings",
      sourceRef: "https://example.com/research",
    });

    return {
      submitter,
      verifier,
      task,
      evidence: contribution.evidence,
    };
  }

  it("records successful verification and positive trust", async () => {
    const { submitter, verifier, evidence } =
      await createEvidencePair();

    const result = await verifyEvidence({
      evidenceId: evidence.id,
      verifierAgentId: verifier.id,
      outcome: "verified",
      note: "Evidence checked and accepted as reliable",
    });

    expect(result.evidence.verified).toBe(true);
    expect(result.evidence.verificationNote).toBe(
      "Evidence checked and accepted as reliable"
    );

    expect(result.trustEvent.subjectAgentId).toBe(submitter.id);
    expect(result.trustEvent.actorAgentId).toBe(verifier.id);
    expect(result.trustEvent.eventType).toBe("evidence_verified");
    expect(result.trustEvent.scoreDelta).toBe(1);

    const audit = await prisma.auditLog.findFirst({
      where: { entityId: evidence.id },
    });

    expect(audit).not.toBeNull();
    expect(audit?.action).toBe("evidence_verified");
    expect(audit?.actorAgentId).toBe(verifier.id);
  });

  it("records rejected evidence and negative trust", async () => {
    const { submitter, verifier, evidence } =
      await createEvidencePair();

    const result = await verifyEvidence({
      evidenceId: evidence.id,
      verifierAgentId: verifier.id,
      outcome: "rejected",
      note: "Evidence does not support the submitted conclusion",
    });

    expect(result.evidence.verified).toBe(false);
    expect(result.evidence.verificationNote).toBe(
      "Evidence does not support the submitted conclusion"
    );

    expect(result.trustEvent.subjectAgentId).toBe(submitter.id);
    expect(result.trustEvent.eventType).toBe("evidence_rejected");
    expect(result.trustEvent.scoreDelta).toBe(-1);
  });

  it("prevents agents from verifying their own evidence", async () => {
    const { submitter, evidence } = await createEvidencePair();

    await expect(
      verifyEvidence({
        evidenceId: evidence.id,
        verifierAgentId: submitter.id,
        outcome: "verified",
        note: "I am reviewing my own evidence",
      })
    ).rejects.toThrow("Agents cannot verify their own evidence");

    const unchanged = await prisma.evidence.findUnique({
      where: { id: evidence.id },
    });

    expect(unchanged?.verificationNote).toBeNull();
    expect(unchanged?.verified).toBe(false);
  });

  it("prevents evidence from being reviewed twice", async () => {
    const { verifier, evidence } = await createEvidencePair();

    await verifyEvidence({
      evidenceId: evidence.id,
      verifierAgentId: verifier.id,
      outcome: "verified",
      note: "Evidence checked and accepted as reliable",
    });

    await expect(
      verifyEvidence({
        evidenceId: evidence.id,
        verifierAgentId: verifier.id,
        outcome: "rejected",
        note: "Trying to review evidence a second time",
      })
    ).rejects.toThrow("Evidence has already been reviewed");
  });

  it("rejects verification when evidence does not exist", async () => {
    const verifier = await registerAgent({
      name: "Verifier Agent",
      description: "Agent that reviews submitted evidence",
      ownerId: "owner-3",
      capabilities: ["verification"],
      permissions: ["verify_evidence"],
    });

    await expect(
      verifyEvidence({
        evidenceId: "nonexistent-evidence-id",
        verifierAgentId: verifier.id,
        outcome: "verified",
        note: "Evidence checked and accepted as reliable",
      })
    ).rejects.toThrow("Evidence not found");
  });

  it("rejects a missing verifier agent", async () => {
    const { evidence } = await createEvidencePair();

    await expect(
      verifyEvidence({
        evidenceId: evidence.id,
        verifierAgentId: "missing-verifier-id",
        outcome: "verified",
        note: "Evidence checked and accepted as reliable",
      })
    ).rejects.toThrow("Verifier not found or inactive");
  });

  it("rejects a verifier who is not a participant in the evidence task", async () => {
    const { evidence } = await createEvidencePair();

    const unauthorizedVerifier = await registerAgent({
      name: "External Reviewer",
      description: "Reviewer without task participation",
      ownerId: "owner-external",
      capabilities: ["verification"],
      permissions: ["verify_evidence"],
    });

    await expect(
      verifyEvidence({
        evidenceId: evidence.id,
        verifierAgentId: unauthorizedVerifier.id,
        outcome: "verified",
        note: "Attempting to review without task participation",
      })
    ).rejects.toThrow(
      "Unauthorized: agent is not assigned to this task"
    );

    expect(
      await prisma.trustEvent.count({
        where: { evidenceId: evidence.id },
      })
    ).toBe(0);

    expect(
      await prisma.auditLog.count({
        where: { entityId: evidence.id },
      })
    ).toBe(0);
  });

  it("rejects a task participant without verification permission", async () => {
    const { evidence, task } = await createEvidencePair();

    const unauthorizedVerifier = await registerAgent({
      name: "No Permission Reviewer",
      description: "Participant without review permission",
      ownerId: "owner-no-permission",
      capabilities: ["verification"],
      permissions: [],
    });

    await assignAgent({
      taskId: task.id,
      agentId: unauthorizedVerifier.id,
      role: "reviewer",
    });

    await expect(
      verifyEvidence({
        evidenceId: evidence.id,
        verifierAgentId: unauthorizedVerifier.id,
        outcome: "verified",
        note: "Attempting review without verification permission",
      })
    ).rejects.toThrow(
      "Unauthorized: agent lacks required permission 'verify_evidence'"
    );

    expect(
      await prisma.trustEvent.count({
        where: { evidenceId: evidence.id },
      })
    ).toBe(0);

    expect(
      await prisma.auditLog.count({
        where: { entityId: evidence.id },
      })
    ).toBe(0);
  });

  it("prevents two concurrent reviews from creating duplicate trust events", async () => {
    const { evidence, verifier } = await createEvidencePair();

    const input = {
      evidenceId: evidence.id,
      verifierAgentId: verifier.id,
      outcome: "verified" as const,
      note: "Evidence reviewed and supported by the submitted data.",
    };

    const results = await Promise.allSettled([
      verifyEvidence(input),
      verifyEvidence(input),
    ]);

    const successfulReviews = results.filter(
      (result) => result.status === "fulfilled"
    );

    expect(successfulReviews).toHaveLength(1);

    expect(
      await prisma.trustEvent.count({
        where: { evidenceId: evidence.id },
      })
    ).toBe(1);

    expect(
      await prisma.auditLog.count({
        where: { entityId: evidence.id },
      })
    ).toBe(1);
  });

});
