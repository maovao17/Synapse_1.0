
import { z } from "zod";
import { prisma } from "../db/client.js";
import {
  assertTaskParticipation,
  assertAgentPermission,
} from "../security/authorization.js";
import { calculateEvidenceHash } from "../security/integrity.js";

const VerifyEvidenceSchema = z.object({
  evidenceId: z.string().min(1),
  verifierAgentId: z.string().min(1),
  outcome: z.enum(["verified", "rejected"]),
  note: z.string().min(10).max(2000),
});

export type VerifyEvidenceInput = z.infer<
  typeof VerifyEvidenceSchema
>;

export async function verifyEvidence(input: VerifyEvidenceInput) {
  const validated = VerifyEvidenceSchema.parse(input);

  const evidence = await prisma.evidence.findUnique({
    where: { id: validated.evidenceId },
  });

  if (!evidence) throw new Error("Evidence not found");

  if (!evidence.submittedByAgentId) {
    throw new Error("Evidence has no submitting agent");
  }

  if (evidence.submittedByAgentId === validated.verifierAgentId) {
    throw new Error("Agents cannot verify their own evidence");
  }

  const verifier = await prisma.agent.findUnique({
    where: { id: validated.verifierAgentId },
  });

  if (!verifier || verifier.status !== "active") {
    throw new Error("Verifier not found or inactive");
  }

  await assertTaskParticipation(
    validated.verifierAgentId,
    evidence.taskId
  );

  await assertAgentPermission(
    validated.verifierAgentId,
    "verify_evidence"
  );

  return prisma.$transaction(async (tx) => {
    // Re-read evidence inside the transaction.
    const currentEvidence = await tx.evidence.findUnique({
      where: { id: validated.evidenceId },
    });

    if (!currentEvidence) {
      throw new Error("Evidence not found");
    }

    if (currentEvidence.verificationNote !== null) {
      throw new Error("Evidence has already been reviewed");
    }

    if (!currentEvidence.contentHash) {
      throw new Error("Evidence integrity check failed: missing hash");
    }

    const currentHash = calculateEvidenceHash(
      currentEvidence.content
    );

    if (currentHash !== currentEvidence.contentHash) {
      throw new Error(
        "Evidence integrity check failed: content hash mismatch"
      );
    }

    const verified = validated.outcome === "verified";
    const scoreDelta = verified ? 1 : -1;

    // Conditional update prevents a second review from succeeding
    // after another request has already reviewed this evidence.
    const claim = await tx.evidence.updateMany({
      where: {
        id: validated.evidenceId,
        verificationNote: null,
      },
      data: {
        verified,
        verificationNote: validated.note,
      },
    });

    if (claim.count !== 1) {
      throw new Error("Evidence has already been reviewed");
    }

    const updatedEvidence = await tx.evidence.findUniqueOrThrow({
      where: { id: validated.evidenceId },
    });

    const trustEvent = await tx.trustEvent.create({
      data: {
        subjectAgentId: currentEvidence.submittedByAgentId!,
        actorAgentId: validated.verifierAgentId,
        evidenceId: currentEvidence.id,
        eventType: verified
          ? "evidence_verified"
          : "evidence_rejected",
        scoreDelta,
        rationale: validated.note,
      },
    });

    await tx.auditLog.create({
      data: {
        actorAgentId: validated.verifierAgentId,
        action: verified
          ? "evidence_verified"
          : "evidence_rejected",
        entityType: "evidence",
        entityId: currentEvidence.id,
        detailsJson: JSON.stringify({
          subjectAgentId: currentEvidence.submittedByAgentId,
          outcome: validated.outcome,
          scoreDelta,
          rationale: validated.note,
        }),
      },
    });

    return {
      evidence: updatedEvidence,
      trustEvent,
    };
  });
}
