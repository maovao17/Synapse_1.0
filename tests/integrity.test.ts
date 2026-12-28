import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { prisma } from "../src/db/client.js";
import { registerAgent } from "../src/agents/registry.js";
import { createTask, assignAgent, submitContribution } from "../src/tasks/collaboration.js";
import {
  calculateEvidenceHash,
  storeEvidenceHash,
  verifyEvidenceIntegrity,
} from "../src/security/integrity.js";

describe("Evidence Integrity", () => {
  let agentId: string;
  let taskId: string;
  let evidenceId: string;

  beforeAll(async () => {
    await prisma.auditLog.deleteMany();
    await prisma.trustEvent.deleteMany();
    await prisma.evidence.deleteMany();
    await prisma.taskParticipation.deleteMany();
    await prisma.task.deleteMany();
    await prisma.agent.deleteMany();

    const agent = await registerAgent({
      name: "Integrity Test Agent",
      description: "Agent used for evidence integrity testing.",
      ownerId: "integrity-owner",
      capabilities: ["research"],
      permissions: ["contribute"],
    });

    agentId = agent.id;

    const task = await createTask({
      title: "Integrity Test Task",
      description: "Task used for evidence integrity testing.",
      createdBy: "integrity-owner",
    });

    taskId = task.id;

    await assignAgent({
      taskId,
      agentId,
      role: "researcher",
    });

    const contribution = await submitContribution({
      taskId,
      agentId,
      outputSummary: "Evidence integrity test contribution.",
      evidenceType: "report",
      evidenceContent: "Original evidence content for hashing.",
      sourceRef: "integrity-test-source",
    });

    evidenceId = contribution.evidence.id;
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

  it("generates a consistent SHA-256 hash", () => {
    const firstHash = calculateEvidenceHash("test evidence");
    const secondHash = calculateEvidenceHash("test evidence");

    expect(firstHash).toBe(secondHash);
    expect(firstHash).toHaveLength(64);
  });

  it("generates different hashes for different content", () => {
    const originalHash = calculateEvidenceHash("original");
    const modifiedHash = calculateEvidenceHash("modified");

    expect(originalHash).not.toBe(modifiedHash);
  });

  it("stores a hash for existing evidence", async () => {
    const result = await storeEvidenceHash(evidenceId);

    expect(result.evidenceId).toBe(evidenceId);
    expect(result.contentHash).toHaveLength(64);

    const storedEvidence = await prisma.evidence.findUnique({
      where: { id: evidenceId },
    });

    expect(storedEvidence?.contentHash).toBe(result.contentHash);
  });

  it("detects unchanged evidence as intact", async () => {
    await storeEvidenceHash(evidenceId);

    const result = await verifyEvidenceIntegrity(evidenceId);

    expect(result.intact).toBe(true);
    expect(result.reason).toBe(
      "Evidence content matches its stored hash"
    );
  });

  it("detects modified evidence as tampered", async () => {
    await storeEvidenceHash(evidenceId);

    await prisma.evidence.update({
      where: { id: evidenceId },
      data: {
        content: "Modified evidence content.",
      },
    });

    const result = await verifyEvidenceIntegrity(evidenceId);

    expect(result.intact).toBe(false);
    expect(result.reason).toBe(
      "Evidence content has been modified"
    );
  });

  it("flags evidence without a stored hash", async () => {
    const evidence = await prisma.evidence.create({
      data: {
        taskId,
        submittedByAgentId: agentId,
        evidenceType: "report",
        content: "Evidence without an integrity hash.",
      },
    });

    const result = await verifyEvidenceIntegrity(evidence.id);

    expect(result.intact).toBe(false);
    expect(result.reason).toBe(
      "Evidence has no stored integrity hash"
    );
  });

  it("throws when evidence does not exist", async () => {
    await expect(
      storeEvidenceHash("missing-evidence-id")
    ).rejects.toThrow("Evidence not found");

    await expect(
      verifyEvidenceIntegrity("missing-evidence-id")
    ).rejects.toThrow("Evidence not found");
  });
});