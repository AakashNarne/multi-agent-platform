# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

(Rendered in a browser at `localhost:3000` and inside a Tauri 2 desktop shell, `frontend/src-tauri/`. The Tauri shell wraps the same web UI; it does not adopt a native OS design language.)

## Users

Anyone who wants AI agents doing work for them on their own computer. Confirmed by the owner (2026-10-25): the audience is not limited to developers. The earlier roadmap line ("power users, indie devs, automation hobbyists comfortable with a terminal") was AI-written and is no longer authoritative. The UI has to work for a first-time, non-technical user and stay fast for someone running dozens of agents.

Job: set up an agent (or install a prebuilt one), talk to it or chain several into a workflow, put it on a schedule, and check what ran and whether it worked.

## Product Purpose

A multi-agent platform you download once and run on your own machine. You build agents (role, goals, instructions, tools, memory, model), compose them into workflows, trigger them manually, on a cron schedule or by webhook, and watch every run live. Success: a user goes from install to a useful agent running, unattended, without reading docs.

## Positioning

- Runs locally as native services; your data and runs stay on your machine. Default model is local (Ollama); cloud providers are optional, chosen per agent.
- One-time purchase (Free / Starter / Pro tiers, see `docs/roadmap.md`), not a subscription.
- A built-in marketplace where users sell and buy agents and workflows (storefront, out of scope for this redesign).

## Operating Context

- Lives open on the desktop alongside the user's other work; checked repeatedly through the day, with long unattended stretches while schedules run.
- Runs stream live over WebSocket: tokens, tool calls, node-by-node workflow progress. Some runs take milliseconds (stub provider), some minutes.
- The backend can be down or restarting (dev reloads, machine wake). The UI must say so plainly and recover by itself.

## Capabilities and Constraints

Routes in `frontend/src/app/`: Overview (`/`), Agents, Library (prebuilt agents), Tools, Workflows (+ React Flow builder at `/workflows/[id]`), Runs, Insights, Schedules.

- Agent: name, role, goals, instructions, tool checklist with backend descriptions, AI settings (provider / model / temperature) over a raw `llm_config` JSON, optional memory. An AI "describe it in plain English" draft flow fills the form.
- One in-flight run per agent (409 `agent_busy`); runs can be cancelled.
- Workflow: DAG of agent nodes, edges may carry conditions; run state derived from the event log so refresh/reconnect rebuilds it.
- Tools: web_search, http_fetch, file_read, file_write, python_exec, sql_query, jailed to a workspace dir.
- Markdown + KaTeX in agent replies.
- Stack (existing): Next.js 14 App Router, TypeScript strict, Radix primitives, TanStack Query, Zustand, React Flow, anime.js v4 (installed). Free / open-source dependencies only.
- Do not touch: generated API types, key/auth plumbing (`lib/env.ts`, `lib/api/client.ts`), the agents loading path (`useAgents`, `GET /api/v1/agents`) must keep working throughout.

## Brand Commitments

None yet. The product has no settled name, logo or voice. Previous visual attempts (Apple/usejarvis synthesis, "Phthalo Green" theme, the Sep 2026 paper/instrument restyle) are rejected by the owner and carry no authority. Owner's named failure modes: generic SaaS layout (sidebar, stat tiles, cards everywhere), default AI palette (blue/purple accent, soft gradients, grey-blue ground), and no personality.

## Evidence on Hand

- Real product data comes only from the running backend. No customers, testimonials, usage numbers or benchmarks exist; none may be invented.
- Prebuilt agent catalog ships from the backend (`/agent-templates`).

## Product Principles

1. The work is the interface: agents, runs and their output lead; chrome recedes.
2. Live means visibly live: a running agent should be felt from anywhere in the app.
3. Plain words over jargon; a non-technical user should never need the docs to finish a task.
4. Honest state: down, busy, failed and empty are designed states, never silent ones.
5. Memorable, not decorated: personality comes from how the product behaves and is structured, not from ornaments.

## Accessibility & Inclusion

WCAG 2.2 AA: 4.5:1 text contrast, visible focus (2.4.7), full keyboard operation, `prefers-reduced-motion` honoured by every animation.
