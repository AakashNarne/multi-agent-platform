/**
 * Hand-written shadow types for Phase 6, mirroring the backend Pydantic
 * schemas. These exist so the UI compiles strictly without depending on the
 * codegen step (`pnpm generate`) having been run yet.
 *
 * After `pnpm generate`, prefer the generated `components["schemas"]["AgentRead"]`
 * etc. and remove the corresponding entry here.
 */

export interface HealthResponse {
  status: string;
}

export interface AgentRead {
  id: string;
  name: string;
  role: string;
  goals: string;
  instructions: string;
  tools: string[];
  memory_config: Record<string, unknown>;
  llm_config: Record<string, unknown>;
  template_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface AgentCreateInput {
  name: string;
  role: string;
  goals?: string;
  instructions?: string;
  tools?: string[];
  memory_config?: Record<string, unknown>;
  llm_config?: Record<string, unknown>;
}

export type AgentUpdateInput = Partial<AgentCreateInput>;

export interface DraftAgentInput {
  description: string;
}

export type Tier = "free" | "starter" | "pro";
export type ModelTier = "basic" | "standard" | "premium";

export interface AgentTemplate {
  id: string;
  name: string;
  role: string;
  goals: string;
  instructions: string;
  tools: string[];
  category: string;
  summary: string;
  min_tier: Tier;
  model_tier: ModelTier;
}

export interface DraftAgentResult {
  name: string;
  role: string;
  goals: string;
  instructions: string;
  tools: string[];
  llm_config: Record<string, unknown>;
  notes: string;
  source: "llm" | "fallback" | "clarify";
  needs_clarification: boolean;
}

export interface ProviderOption {
  provider: string;
  model: string;
}

export interface ToolInfo {
  name: string;
  description: string;
}

export interface AgentConfigDefaults {
  provider: string;
  model: string;
  enabled_providers: ProviderOption[];
  tools: ToolInfo[];
}

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface AgentRunResult {
  run_id: string;
  status: string;
  output: string;
  tokens_in: number;
  tokens_out: number;
  error: string | null;
}

export interface MemoryRead {
  id: string;
  content: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface MessageRead {
  id: string;
  run_id: string;
  agent_id: string | null;
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  tool_calls: Array<{
    id: string;
    name: string;
    arguments: Record<string, unknown>;
  }> | null;
  tool_call_id: string | null;
  tokens_in: number;
  tokens_out: number;
  latency_ms: number;
  created_at: string;
}

export interface RunEvent {
  type: string;
  run_id: string;
  ts?: number;
  payload?: Record<string, unknown>;
}

export interface StatusCounts {
  pending: number;
  running: number;
  completed: number;
  failed: number;
  cancelled: number;
}

export interface LatencySummary {
  samples: number;
  p50_ms: number;
  p95_ms: number;
  max_ms: number;
}

export interface StatsBucket {
  ts: string;
  status: StatusCounts;
  runs: number;
  tokens_in: number;
  tokens_out: number;
  latency: LatencySummary;
}

export interface RunStats {
  bucket_size: "hour" | "day";
  since: string;
  until: string;
  total_runs: number;
  status: StatusCounts;
  tokens_in_total: number;
  tokens_out_total: number;
  latency: LatencySummary;
  buckets: StatsBucket[];
}

export interface RunCostSummary {
  run_id: string;
  tokens_in: number;
  tokens_out: number;
  latency_ms: number;
  message_count: number;
}

export interface ToolDescriptor {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface WorkflowNodeShape {
  id: string;
  agent_id: string;
  input?: string;
  position?: { x: number; y: number } | null;
}

export interface WorkflowEdgeShape {
  source: string;
  target: string;
  condition?: string | null;
}

export interface WorkflowDefinition {
  nodes: WorkflowNodeShape[];
  edges: WorkflowEdgeShape[];
}

export interface WorkflowRead {
  id: string;
  name: string;
  description: string;
  definition: WorkflowDefinition;
  created_at: string;
  updated_at: string;
}

export interface WorkflowCreateInput {
  name: string;
  description?: string;
  nodes: WorkflowNodeShape[];
  edges: WorkflowEdgeShape[];
}

export type WorkflowUpdateInput = Partial<WorkflowCreateInput>;

export interface WorkflowRunResult {
  run_id: string;
  status: string;
  outputs: Record<string, string>;
  skipped: string[];
  failed: string[];
  error: string | null;
}

export type TriggerType = "cron" | "webhook";

export interface TriggerRead {
  id: string;
  workflow_id: string;
  name: string;
  type: TriggerType;
  enabled: boolean;
  webhook_token: string | null;
  config: {
    expression?: string;
    timezone?: string;
    inputs?: Record<string, unknown>;
  };
  last_fired_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface SchedulerJobSnapshot {
  id: string;
  next_run_time: string | null;
  trigger: string;
}

export interface SchedulerStatus {
  running: boolean;
  jobs: SchedulerJobSnapshot[];
}

export interface RunRead {
  id: string;
  type: "agent" | "workflow";
  target_id: string;
  status: "pending" | "running" | "completed" | "failed" | "cancelled";
  trigger_type: "manual" | "cron" | "webhook";
  input: Record<string, unknown>;
  output: Record<string, unknown> | null;
  error: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}
