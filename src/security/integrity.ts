import { createHash } from "node:crypto";
import { prisma } from "../db/client.js";

export function calculateEvidenceHash(content: string): string {
  return createHash("sha256").update(content, "utf8").digest("hex");
}

export async function storeEvidenceHash(evidenceId: string) {
  const evidence = await prisma.evidence.findUnique({
    where: { id: evidenceId },
    select: {
      id: true,
      content: true,
    },
  });

  if (!evidence) {
    throw new Error("Evidence not found");
  }

  const contentHash = calculateEvidenceHash(evidence.content);

  await prisma.evidence.update({
    where: { id: evidenceId },
    data: { contentHash },
  });

  return {
    evidenceId,
    contentHash,
  };
}

export async function verifyEvidenceIntegrity(evidenceId: string) {
  const evidence = await prisma.evidence.findUnique({
    where: { id: evidenceId },
    select: {
      id: true,
      content: true,
      contentHash: true,
    },
  });

  if (!evidence) {
    throw new Error("Evidence not found");
  }

  if (!evidence.contentHash) {
    return {
      evidenceId,
      intact: false,
      reason: "Evidence has no stored integrity hash",
    };
  }

  const currentHash = calculateEvidenceHash(evidence.content);

  const intact = currentHash === evidence.contentHash;

  return {
    evidenceId,
    intact,
    storedHash: evidence.contentHash,
    currentHash,
    reason: intact
      ? "Evidence content matches its stored hash"
      : "Evidence content has been modified",
  };
}