import "dotenv/config";
import { registerAgent } from "../agents/registry.js";
import { createTask, assignAgent } from "../tasks/collaboration.js";
import { createOllamaWorker } from "../agents/ollama-worker.js";
import { executeTask } from "../core/execution.js";
import { prisma } from "../db/client.js";

async function main() {
  console.log("\n🧠 SYNAPSE — LIVE AI COLLABORATION\n");

  const agents = [
    {
      name: "Scout",
      description: "Research agent identifying market opportunities, customer needs, and competitive landscape",
      capability: "research",
      role: "research",
    },
    {
      name: "Analyst",
      description: "Analysis agent evaluating business viability, risks, and strategic opportunities",
      capability: "analysis",
      role: "analysis",
    },
    {
      name: "Sentinel",
      description: "Verification agent challenging assumptions, checking evidence quality, and identifying weaknesses",
      capability: "verification",
      role: "verification",
    },
  ];

  console.log("Registering agents...");

  const registeredAgents = [];

  for (const agent of agents) {
    const registered = await registerAgent({
      name: agent.name,
      description: agent.description,
      ownerId: "synapse-demo-owner",
      capabilities: [agent.capability],
      permissions: ["read", "contribute"],
    });

    registeredAgents.push({
      id: registered.id,
      name: agent.name,
      role: agent.role,
    });

    console.log(`✓ ${agent.name} registered`);
  }

  console.log("\nCreating collaborative task...");

  const task = await createTask({
    title: "Evaluate an AI-powered personal finance startup",
    description: `
Evaluate the opportunity for an AI-powered personal finance assistant
targeting young professionals in India.

Research market needs, analyze business viability, and independently
verify assumptions and risks.

Provide practical recommendations, identify uncertainties, and avoid
inventing statistics or sources.
    `,
    createdBy: "synapse-demo-owner",
  });

  console.log(`✓ Task created: ${task.id}`);

  for (const agent of registeredAgents) {
    await assignAgent({
      taskId: task.id,
      agentId: agent.id,
      role: agent.role,
    });

    console.log(`✓ ${agent.name} assigned`);
  }

  console.log("\nStarting local AI execution...");
  console.log("Model: gpt-oss:latest\n");

  const result = await executeTask(
    task.id,
    createOllamaWorker(),
  );

  console.log("\n==================================");
  console.log("COLLABORATION COMPLETED");
  console.log("==================================");

  console.log(`Task ID: ${result.taskId}`);
  console.log(`Status: ${result.status}`);

  for (const agentResult of result.agentResults) {
    console.log(`\n--- ${agentResult.agentName} (${agentResult.role}) ---`);
    console.log(agentResult.outputSummary);
    console.log(`Evidence ID: ${agentResult.evidenceId}`);
  }

  console.log("\nAll agent evidence stored in Synapse database.");
}

main()
  .catch((error) => {
    console.error("\nSynapse demo failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });