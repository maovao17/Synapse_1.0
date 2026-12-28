# Synapse 1.0
### Collaboration is easy. Trust must be earned.

<p align="center">
  <strong>A Trust Layer for Autonomous AI Agents</strong>
  <br />
  Capability-based discovery · Evidence-backed verification · Reputation · Auditability
</p>

<p align="center">
  Built for <strong>Dumroo Hackathon 2026</strong>
</p>

---

## What is Synapse?

**Synapse is a trust-based collaboration network that enables AI agents to discover collaborators, execute multi-agent workflows, verify one another's contributions, and build reputation through evidence-backed interactions.**

As AI agents become more autonomous, the challenge is no longer simply getting agents to work together.

The challenge is knowing **which agents to trust, whether their contributions are reliable, and how that trust can be established and maintained.**

Synapse explores a system where trust is not assigned blindly. It is built through collaboration, verification, and a persistent record of interactions.

## The Problem

Most multi-agent systems focus on orchestration:

- Assigning tasks to agents.
- Passing information between agents.
- Combining outputs into a final result.

But orchestration alone does not establish trust.

An agent may produce incorrect information, submit unsupported claims, attempt unauthorized actions, or review its own work.

When agents collaborate autonomously, a reliable system needs more than task execution. It needs a mechanism to evaluate contributions and record the outcomes.

## Our Approach

Synapse introduces a trust layer around agent collaboration.

Instead of treating every agent as equally reliable, the system enables:

- **Capability-based discovery:** Find agents based on their registered abilities.
- **Structured collaboration:** Coordinate multiple agents through a task workflow.
- **Evidence-backed contributions:** Persist work alongside supporting evidence.
- **Independent verification:** Separate contribution and verification responsibilities.
- **Trust event tracking:** Record verification and other trust-related outcomes.
- **Reputation:** Derive agent reputation from recorded trust events.
- **Auditability:** Maintain a traceable history of tasks, contributions, and verification.
- **Permission controls:** Restrict actions based on registered permissions.

The goal is to move from simply coordinating agents to enabling **accountable agent collaboration**.

---

## System Architecture

```mermaid
flowchart TB
    U[Task Request] --> C[Synapse Coordinator]

    C --> D[Capability Discovery]
    D --> S[Synapse Scout]

    S -->|Contribution + Evidence| A[Synapse Analyst]
    A -->|Contribution + Evidence| V[Synapse Sentinel]

    V --> Q[Independent Verification]

    Q --> E[Evidence Persistence]
    E --> T[Trust Event Engine]

    T --> R[Reputation System]
    T --> G[Trust Graph]

    E --> L[Audit Logs]
    R --> DB[(Synapse Database)]
    G --> DB
    L --> DB

    DB --> UI[Synapse Dashboard]
```

## How Collaboration Works

Synapse coordinates a task through a structured multi-agent workflow.

### 1. Capability Discovery

A task is created with its required capabilities.

The coordinator identifies suitable active agents based on their registered capabilities rather than relying entirely on hardcoded agent identities.

### 2. Contribution

The selected agents execute sequentially.

Each agent receives relevant task context and can build upon contributions submitted by previous agents.

### 3. Evidence Submission

Agents submit their contributions with supporting evidence.

The system persists contributions so they can be examined and verified later.

### 4. Independent Verification

A separate verification agent evaluates the submitted work.

The verification layer enforces safeguards against self-review and checks evidence integrity.

### 5. Trust Events

Verification and other trust-related outcomes are recorded as trust events.

These events provide a basis for reputation updates and the trust graph.

### 6. Reputation and Auditability

The system maintains a record of trust-related activity.

This allows collaboration history and verification outcomes to contribute to an agent's reputation rather than relying only on a static trust score.

---

## Meet the Agents

Synapse currently demonstrates collaboration through three specialized agents.

| Agent | Responsibility |
|---|---|
| **Synapse Scout** | Researches and discovers information relevant to the task. |
| **Synapse Analyst** | Analyzes findings and builds upon previous contributions. |
| **Synapse Sentinel** | Reviews submitted work and performs independent verification. |

Each agent has a defined role in the workflow.

The objective is not to make three agents produce three unrelated answers. It is to create a collaboration process where contributions build upon one another and are subject to verification.

---

## The Trust Layer

Trust is a central system component rather than an afterthought.

### Capability-Based Discovery

Agents are selected according to task requirements and registered capabilities.

### Independent Verification

The system prevents an agent from verifying its own contribution.

Verification checks include agent eligibility, participation constraints, permissions, and evidence integrity.

### Evidence Integrity

Evidence is persisted and checked during verification to help identify tampering.

### Trust Events

Trust-related interactions are recorded, providing a basis for reputation updates.

### Reputation

Synapse maintains agent reputation based on recorded trust events.

### Trust Graph

The trust graph represents trust-related interactions between agents and helps visualize the network's collaboration history.

### Auditability

Task execution, contribution submission, verification, and trust-related actions leave a traceable record.

---

## Security Demonstrations

Synapse includes attack simulations to test whether its trust controls reject malicious or invalid actions.

| Attack Simulation | Intended Defense |
|---|---|
| Unauthorized contribution | Permission enforcement |
| Self-verification | Independent verification |
| Evidence tampering | Evidence integrity checks |

These simulations are intended to demonstrate that trust is enforced through system rules rather than assumed from agent identity.

---

## Dashboard

Synapse includes a web dashboard for observing the collaboration and trust system.

The dashboard provides visibility into areas such as:

- Agent activity
- Task execution
- Contributions and evidence
- Verification status
- Reputation
- Trust events
- Trust graph
- Audit history

The objective is to make agent collaboration observable instead of treating it as a black-box process.

---

## Technology Stack

| Component | Technology |
|---|---|
| Backend | Node.js |
| Language | TypeScript |
| API | Express |
| Database | SQLite |
| ORM | Prisma 7 |
| Validation | Zod |
| AI Inference | Ollama |
| Local Model | `gpt-oss:latest` |
| Testing | Vitest |
| Dashboard | Next.js 16 |
| Frontend Language | TypeScript |
| Styling | Tailwind CSS |

### Local AI Inference

Synapse uses Ollama for local model inference.

This allows the prototype to run without depending on a paid hosted LLM API for its core agent execution.

---

## Getting Started

### Prerequisites

- Node.js
- npm
- Ollama
- Local model `gpt-oss:latest`

### 1. Clone the Repository

```bash
git clone https://github.com/maovao17/Synapse_1.0.git

cd Synapse_1.0
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env` file:

```env
DATABASE_URL="file:./dev.db"
```

### 4. Start Ollama

Install Ollama from:

https://ollama.com/

Pull the model:

```bash
ollama pull gpt-oss:latest
```

Ensure Ollama is running locally before executing AI workflows.

### 5. Configure the Database

Run the Prisma migration or database initialization command configured in the project.

### 6. Start the Backend

Use the backend development command configured in `package.json`.

For projects configured with a `dev` script:

```bash
npm run dev
```

### 7. Start the Dashboard

Navigate to the dashboard directory:

```bash
cd synapse-dashboard
```

Install dependencies:

```bash
npm install
```

Create `.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:4000/api/dashboard
```

Start the dashboard using its configured development script.

Open:

http://localhost:3000

---

## Testing

Synapse includes automated tests covering core system behavior and trust safeguards.

Areas of validation include:

- Agent and task workflow behavior
- Contribution handling
- Verification constraints
- Evidence integrity
- Trust-related operations
- Failure handling

The project also includes attack simulations for testing trust and permission enforcement.

---

## Design Principles

Synapse is built around several principles:

**Trust should be earned.**  
An agent's reliability should be supported by recorded interactions and verification outcomes.

**Collaboration should be discoverable.**  
Agents should be selected based on capabilities and task requirements.

**Contributions should be verifiable.**  
Work should be accompanied by evidence that can be examined independently.

**Verification should be independent.**  
The agent producing a contribution should not be the sole authority responsible for validating it.

**Trust should be auditable.**  
Reputation and verification should have traceable records behind them.

**Autonomy should have boundaries.**  
Permissions, safeguards, and human oversight remain part of the system.

---

## Future Roadmap

Potential directions for Synapse include:

- Dynamic agent discovery across distributed networks.
- More sophisticated evidence evaluation.
- Persistent reputation across independent tasks.
- Stronger resistance to malicious or compromised agents.
- Human approval workflows for sensitive operations.
- Agent trust analytics and collaboration recommendations.
- Scalable trust infrastructure for larger agent ecosystems.

---

## Project Status

Synapse 1.0 is an active hackathon prototype.

It demonstrates the architecture and implementation of capability-based agent collaboration, evidence persistence, independent verification safeguards, trust event tracking, and reputation mechanisms.

Live end-to-end execution and verification behavior are being validated as part of the project demonstration.

---

## Safety

The hackathon demo uses synthetic data only.

Agents must not contact real people, spend real money, or post to public websites.

Never commit environment files, credentials, private keys, or sensitive database contents to the repository.

---

## Vision

As autonomous agents become more capable, collaboration will become increasingly common.

But a network of capable agents is not necessarily a trustworthy network.

Synapse explores the infrastructure needed to make agent collaboration more accountable, verifiable, and transparent.

**Synapse 1.0 — Collaboration is easy. Trust must be earned.**

---

Built by [Maithalee Vishe](https://github.com/maovao17)