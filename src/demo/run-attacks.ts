
import { prisma } from "../db/client.js";
import { registerAgent } from "../agents/registry.js";
import {
  createTask,
  assignAgent,
  submitContribution,
} from "../tasks/collaboration.js";
import { verifyEvidence } from "../trust/verification.js";
import { verifyEvidenceIntegrity } from "../security/integrity.js";

function section(title: string) {
  console.log("\n" + "=".repeat(60));
  console.log(title);
  console.log("=".repeat(60));
}

function blocked(message: string) {
  console.log("ATTACK BLOCKED");
  console.log(`Reason: ${message}`);
}

async function runAttacks() {
  const suffix = Date.now().toString();

  try {
    const submitter = await registerAgent({
      name: `ResearchAgent${suffix}`,
      description: "Legitimate research agent for security demonstration",
      ownerId: "demo-owner-1",
      capabilities: ["research"],
      permissions: ["read"],
    });

    const verifier = await registerAgent({
      name: `VerifierAgent${suffix}`,
      description: "Independent evidence verification agent",
      ownerId: "demo-owner-2",
      capabilities: ["verification"],
      permissions: ["verify_evidence"],
    });

    const attacker = await registerAgent({
      name: `AttackerAgent${suffix}`,
      description: "Untrusted agent attempting unauthorized actions",
      ownerId: "demo-owner-3",
      capabilities: ["research", "verification"],
      permissions: [],
    });

    const task = await createTask({
      title: "Synapse security demonstration",
      description: "Demonstrate authorization and evidence integrity controls",
      createdBy: "human-demo-owner",
    });

    await assignAgent({
      taskId: task.id,
      agentId: submitter.id,
      role: "researcher",
    });

    await assignAgent({
      taskId: task.id,
      agentId: verifier.id,
      role: "verifier",
    });

    const contribution = await submitContribution({
      taskId: task.id,
      agentId: submitter.id,
      outputSummary: "Research findings submitted for independent verification",
      evidenceType: "report",
      evidenceContent: "Evidence supporting the original research findings",
      sourceRef: "https://example.com/research",
    });

    // Attack 1: Unassigned agent tries to submit a contribution.
    section("ATTACK 1 — Unauthorized Task Contribution");

    try {
      await submitContribution({
        taskId: task.id,
        agentId: attacker.id,
        outputSummary: "Attempting to inject unauthorized research",
        evidenceType: "report",
        evidenceContent: "Unauthorized attacker-generated evidence",
      });

      console.log("WARNING: Attack unexpectedly succeeded");
    } catch (error) {
      blocked(
        error instanceof Error ? error.message : String(error)
      );
    }

    // Attack 2: Submitter tries to verify its own evidence.
    section("ATTACK 2 — Self-Verification / Fake Trust");

    try {
      await verifyEvidence({
        evidenceId: contribution.evidence.id,
        verifierAgentId: submitter.id,
        outcome: "verified",
        note: "Attempting to approve my own submitted evidence",
      });

      console.log("WARNING: Attack unexpectedly succeeded");
    } catch (error) {
      blocked(
        error instanceof Error ? error.message : String(error)
      );
    }

    // Attack 3: Evidence is altered after its hash was stored.
    section("ATTACK 3 — Evidence Tampering");

    await prisma.evidence.update({
      where: { id: contribution.evidence.id },
      data: {
        content: "ALTERED evidence content attempting to manipulate trust",
      },
    });

    const integrity = await verifyEvidenceIntegrity(
      contribution.evidence.id
    );

    console.log("Integrity result:", integrity);

    try {
      await verifyEvidence({
        evidenceId: contribution.evidence.id,
        verifierAgentId: verifier.id,
        outcome: "verified",
        note: "Attempting to verify evidence after tampering",
      });

      console.log("WARNING: Tampered evidence was accepted");
    } catch (error) {
      blocked(
        error instanceof Error ? error.message : String(error)
      );
    }

    section("ATTACK DEMO SUMMARY");

    console.log("Unauthorized contribution: tested");
    console.log("Self-verification attempt: tested");
    console.log("Evidence tampering: tested");
    console.log("Security outcomes printed above.");
  } finally {
    await prisma.$disconnect();
  }
}

runAttacks().catch((error) => {
  console.error("Attack demo failed:", error);
  process.exitCode = 1;
});
