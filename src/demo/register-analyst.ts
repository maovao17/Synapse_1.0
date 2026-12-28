import { registerAgent } from "../agents/registry.js";

const analyst = await registerAgent({
    name: "Synapse Analyst",
    description:
        "AI agent specializing in business analysis, strategic evaluation, and decision support.",
    ownerId: "human-demo",
    capabilities: ["analysis"],
    permissions: [],
});

console.log("Analyst agent registered:");
console.log(analyst);

process.exit(0);