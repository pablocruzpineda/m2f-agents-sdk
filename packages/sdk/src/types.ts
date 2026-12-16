/**
 * Types for the Mind2Flow API v1.
 * Contract reference: openapi/v1.json (served live at /api/v1/openapi.json).
 */

/** Standard response envelope returned by every endpoint. */
export interface Envelope<T = unknown> {
  status: number;
  message: string;
  payload?: T;
}

export interface Pagination {
  total: number;
  limit: number;
  offset: number;
}

// ---------------------------------------------------------------------------
// Agents
// ---------------------------------------------------------------------------

/** Where a prompt change came from. */
export type PromptVersionSource = 'console' | 'api' | 'mcp' | 'copilot' | 'crew' | 'import' | 'restore' | 'system';

/** One saved system prompt of an agent (without its text). */
export interface PromptVersionSummary {
  version: number;
  createdAt: string;
  source: PromptVersionSource | null;
  userId: string | null;
  userName: string | null;
  /** e.g. "Restored from version 3 (via api)" or "Prompt before version history". */
  note: string | null;
  /** Characters. */
  length: number;
  /** The prompt the agent has now. */
  current: boolean;
}

export interface PromptVersion extends PromptVersionSummary {
  systemPrompt: string;
}

export interface PromptVersionList {
  agentId: string;
  currentVersion: number | null;
  total: number;
  /** Newest first, up to 200. */
  versions: PromptVersionSummary[];
}

export interface PromptVersionDiff {
  from: number;
  to: number | 'current';
  added: number;
  removed: number;
  /** Only the changed lines, unless `full` was asked. */
  lines: Array<{ type: 'same' | 'added' | 'removed'; text: string }>;
}

export interface PromptVersionRestore {
  restoredFrom: number;
  /** The new version it was saved as (or the same one, when nothing changed). */
  version: number | null;
  changed: boolean;
}

export interface Agent {
  id: string;
  name: string;
  description?: string | null;
  systemPrompt?: string | null;
  type?: string;
  /** "active" while the agent answers. */
  status?: string;
  modelProvider?: string | null;
  models?: Record<string, string | null> | null;
  temperature?: number | null;
  maxTokens?: number | null;
  customApiBase?: string | null;
  toolsConfig?: unknown;
  inputConfig?: unknown;
  outputConfig?: unknown;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: unknown;
}

export interface AgentCreateParams {
  name: string;
  description?: string;
  systemPrompt?: string;
  type?: string;
  toolId?: string;
  customToolId?: string;
  modelProvider?: string;
  models?: Record<string, string>;
  temperature?: number;
  maxTokens?: number;
  customApiBase?: string;
  inputConfig?: unknown;
  outputConfig?: unknown;
  toolsConfig?: unknown;
}

export type AgentUpdateParams = Partial<AgentCreateParams> & {
  /** "inactive" pauses the agent: it stops answering on its channels until set back to "active". */
  status?: 'active' | 'inactive';
};

export interface AgentActivity {
  id: string;
  agentId: string;
  type?: string;
  input?: unknown;
  output?: unknown;
  createdAt?: string;
  [key: string]: unknown;
}

export interface AgentExecutionResult {
  executionId: string;
  agentId: string;
  result: unknown;
}

export interface ExecuteAgentParams {
  /** Input payload passed to the agent (string or structured object). */
  input: unknown;
  /** Max wait in milliseconds (1000–300000, default 120000). */
  timeout?: number;
  /**
   * Who the conversation is with (your own user, ticket or chat id, up to 200 characters). The agent keeps one memory
   * per sessionId; without it and without `sender`, every call shares the same memory.
   */
  sessionId?: string;
  /** The person writing (e.g. a phone number). Used as the memory key when there is no `sessionId`. */
  sender?: string;
}

// ---------------------------------------------------------------------------
// Crews
// ---------------------------------------------------------------------------

export interface Crew {
  id: string;
  name: string;
  description?: string | null;
  agents?: unknown[];
  workflow?: unknown;
  createdAt?: string;
  /** API-input crews: the public webhook that runs the crew (the builder's Input node URL); null for WhatsApp input. */
  inputWebhookUrl?: string | null;
  [key: string]: unknown;
}

export interface CrewCreateParams {
  name: string;
  description?: string;
  agents?: unknown[];
  workflow?: unknown;
  [key: string]: unknown;
}

export interface CrewExecution {
  id: string;
  crewId: string;
  status: 'pending' | 'running' | 'paused' | 'completed' | 'failed' | string;
  /** The message, sender, channel and threadId of the run. */
  inputData?: unknown;
  /** finalOutput, replyTo and, for a paused run, waitingFor and question. */
  outputData?: unknown;
  /** Per-step results, with an orchestrator's delegations. */
  stepResults?: unknown;
  errorMessage?: string | null;
  /** Milliseconds. */
  duration?: number | null;
  /** Only on what `crews.execute` returns: the run's answer and steps. */
  result?: CrewRunResult;
  createdAt?: string;
  completedAt?: string | null;
  [key: string]: unknown;
}

/** One question an orchestrator asked a team member, and the answer. */
export interface CrewDelegation {
  agentId: string | null;
  agentName: string;
  task: string;
  output: string | null;
  error: string | null;
  durationMs?: number;
}

export interface CrewRunStep {
  agentId: string;
  agentName: string;
  status: string;
  stepNumber: number;
  output?: string | null;
  error?: string | null;
  nodeType: string;
  /** Orchestrator steps: whom the lead asked, what, and the answers. */
  delegations?: CrewDelegation[];
}

/** What a crew run produced. */
export interface CrewRunResult {
  status: 'completed' | 'failed' | 'paused';
  finalOutput: string | null;
  steps: CrewRunStep[];
  error: string | null;
  /** A paused run: the question waiting for an answer. */
  currentQuestion: string | null;
  threadId: string | null;
  /** A paused run: who must answer (a human expert, or the user). */
  waitingFor: 'expert' | 'user' | null;
  /** A paused run: whether whoever must answer was told. */
  notified: boolean;
}

// ---------------------------------------------------------------------------
// Crew blueprints: a crew described in plain terms, compiled by the server into
// the same flow and diagram the console builder draws.
// ---------------------------------------------------------------------------

/** An orchestrator: the lead decides which members to ask and writes the answer. */
export interface CrewBlueprintTeam {
  /** Agent id of the lead; it thinks with its agent's Thinking model. */
  lead: string;
  /** 1–5 agent ids, the lead not among them. */
  members: string[];
  task?: string;
  /** Most questions the lead may ask in one run (1–12). */
  maxQuestions?: number;
  /** Ask independent questions at the same time (default true). */
  parallel?: boolean;
}

export interface CrewBlueprintApiSend {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** Supports {{variables}} such as {{sender}}. */
  url: string;
  headers?: Record<string, string>;
  /** JSON object or string; supports {{previous_output}} and other variables. */
  body?: string | Record<string, unknown> | unknown[];
  /** Dot path of the response to pass on, e.g. "result.id". */
  responseMapping?: string;
  /** Wait for the response (default true). */
  wait?: boolean;
}

/**
 * One step. `apiSend` / `whatsappSend` come right after an agent step; a nested
 * `if` / `switch` is the last step of its branch.
 */
export type CrewBlueprintStep =
  | { agent: string; task?: string; interactive?: boolean; interactionType?: 'user-approval' | 'system-response' | 'user-input' | 'manual-validation' | 'custom'; humanExpert?: string; doneKeywords?: string }
  | { team: CrewBlueprintTeam }
  | { if: string; then?: CrewBlueprintStep[]; else?: CrewBlueprintStep[] }
  | {
      switch: string;
      cases: Array<{ value: string; description?: string; steps?: CrewBlueprintStep[] }>;
      default?: CrewBlueprintStep[];
    }
  | { apiSend: CrewBlueprintApiSend }
  | { whatsappSend: { to: string; message: string } };

interface CrewBlueprintBase {
  name: string;
  description?: string;
  input?: 'api' | 'whatsapp';
  /** WhatsApp input: the device the crew answers on. */
  inputDeviceId?: string;
  output?: 'api' | 'whatsapp';
  /** API output: where the answer is also POSTed. */
  outputUrl?: string;
  outputDeviceId?: string;
  settings?: {
    onError?: 'stop' | 'retry' | 'continue';
    retries?: number;
    stepTimeoutSeconds?: number;
    passContext?: boolean;
  };
}

/** A crew in plain terms: either a list of steps, or one team. */
export type CrewBlueprint =
  | (CrewBlueprintBase & { steps: CrewBlueprintStep[]; team?: never })
  | (CrewBlueprintBase & { team: CrewBlueprintTeam; steps?: never });

/** A dry run's answer: what would be created or changed. */
export interface CompiledCrew {
  name: string;
  description?: string;
  agentIds: string[];
  executionFlow: unknown[];
  workflowLayout: { nodes: unknown[]; edges: unknown[] };
  inputConfig?: unknown;
  outputConfig?: unknown;
  executionConfig?: unknown;
  [key: string]: unknown;
}

// ---------------------------------------------------------------------------
// Devices
// ---------------------------------------------------------------------------

export interface Device {
  id: string;
  name: string;
  type: string;
  isConnected?: boolean;
  createdAt?: string;
  [key: string]: unknown;
}

export interface DeviceCreateParams {
  name: string;
  type: string;
  config?: unknown;
  [key: string]: unknown;
}

// ---------------------------------------------------------------------------
// Custom tools
// ---------------------------------------------------------------------------

export interface CustomTool {
  id: string;
  name: string;
  description: string;
  code: string;
  category?: string | null;
  tags?: string[];
  isPublic?: boolean;
  version?: string | null;
  createdAt?: string;
  [key: string]: unknown;
}

export interface CustomToolCreateParams {
  name: string;
  description: string;
  /** Python source. */
  code: string;
  examples?: string[];
  category?: string;
  tags?: string[];
  /** Public: every account can discover and use it. Platform administrators only (403 otherwise). */
  isPublic?: boolean;
}

export interface PythonExecution {
  stdout: string;
  stderr: string;
  executionTime: number;
  success: boolean;
}

export interface ExecutePythonParams {
  /** Python source to run in the sandbox. */
  code: string;
  /** Optional data made available to the script. */
  webhookData?: Record<string, unknown>;
  /** Seconds (1–300, default 60). */
  timeout?: number;
}

// ---------------------------------------------------------------------------
// Scheduled tasks
// ---------------------------------------------------------------------------

export type ScheduleType = 'cron' | 'interval' | 'once';

export interface ScheduledTask {
  id: string;
  agentId: string;
  name: string;
  description?: string | null;
  enabled?: boolean;
  scheduleType: ScheduleType | string;
  cronExpression?: string | null;
  timezone?: string | null;
  intervalMs?: number | null;
  runAt?: string | null;
  message: string;
  createdAt?: string;
  [key: string]: unknown;
}

/** One run of a scheduled task. */
export interface ScheduledTaskExecution {
  id: string;
  taskId: string;
  status: 'running' | 'ok' | 'error' | 'timeout' | string;
  startedAt: string;
  completedAt?: string | null;
  durationMs?: number | null;
  /** The agent reply as text, whole up to 100,000 characters (a crew run: its final answer). */
  response?: string | null;
  error?: string | null;
  createdAt?: string;
}

/** What `scheduledTasks.run()` returns. */
export interface ScheduledTaskRunResult {
  /** The agent reply as text, as stored in the execution history. */
  response?: string;
  error?: string | null;
}

export interface ScheduledTaskCreateParams {
  agentId: string;
  name: string;
  description?: string;
  scheduleType: ScheduleType;
  cronExpression?: string;
  timezone?: string;
  intervalMs?: number;
  runAt?: string;
  message: string;
}

export type ScheduledTaskUpdateParams = Partial<Omit<ScheduledTaskCreateParams, 'agentId'>> & {
  enabled?: boolean;
};

// ---------------------------------------------------------------------------
// Account
// ---------------------------------------------------------------------------

export interface AccountMe {
  user: {
    id: string;
    name?: string | null;
    email: string;
    createdAt?: string;
    subaccountId?: string | null;
  };
  auth: {
    method: 'api-key' | 'jwt';
    apiKeyId?: string;
    scopes?: string[];
  };
}

// ---------------------------------------------------------------------------
// Knowledge (GraphOS)
// ---------------------------------------------------------------------------

export interface KnowledgeFact {
  uuid?: string | null;
  fact: string;
  valid_at?: string | null;
  /** In the future = validity window end; in the past = superseded. */
  invalid_at?: string | null;
}

/** One graph besides the shared one: an agent's documents, or what it learned from its conversations. */
export interface KnowledgeNamespace {
  namespace: string;
  agent_id: string;
  source_count: number;
  kind?: 'documents' | 'conversations';
}

/** Options for {@link KnowledgeResource.search}. Use `asOf` or a window (`validFrom`/`validTo`), not both. */
export interface KnowledgeSearchOptions {
  numResults?: number;
  /** A person, company or product the results should center on. */
  focus?: string;
  /** ISO date-time: only facts true at that moment. */
  asOf?: string;
  /** ISO date-time: start of a window. */
  validFrom?: string;
  /** ISO date-time: end of a window. */
  validTo?: string;
}

/** Everything a search returns: facts, entity summaries, verbatim passages, topics. */
export interface KnowledgeSearchResult {
  query: string;
  results: KnowledgeFact[];
  entities: Array<{ uuid?: string | null; name: string; summary?: string | null }>;
  passages: Array<{ uuid?: string | null; name?: string | null; content: string; source?: string | null }>;
  communities: Array<{ uuid?: string | null; name?: string | null; summary?: string | null }>;
  focus_resolved?: { uuid?: string | null; name: string; summary?: string | null } | null;
}

/** One question asked of every thread/document in a set. */
export interface KnowledgeAnalyzeParams {
  question: string;
  /**
   * What to return per item (1-8), e.g. `{ name: 'reason', description: 'why they did not buy' }`.
   * `options` (max 20) makes a field take only those values — anything else goes to its own
   * catch-all option ("Other"/"Otro"), or "other" — so every item lands in the same buckets.
   */
  /**
   * `options`: the only values a field may take (anything else goes to its catch-all, "Other"/"Otro").
   * `empty`: which of those options mean "nothing to count" (e.g. "Not mentioned") — counted, but shown apart.
   */
  fields: Array<{ name: string; description?: string; options?: string[]; empty?: string[] }>;
  validFrom?: string;
  validTo?: string;
  /** Conversation graphs: only these contacts (phone, WhatsApp id or session id). */
  contacts?: string[];
  /** Only the items a search for this text finds. */
  query?: string;
  /** At most this many items, most recent first (default 60; max 300 with `analyze`, 2000 with `startAnalysis`). */
  maxItems?: number;
  /** Return the size and estimated cost of the set without reading it. */
  dryRun?: boolean;
  /** Pattern: every other field broken down by this field's values (must name one of the fields). Computed by code, no extra cost. */
  crossBy?: string;
  /** Pattern: every field's values counted per month of each item's date. */
  byMonth?: boolean;
}

/** `crossBy`: every other field broken down by the values of the crossed field. */
export interface KnowledgeAnalysisCross {
  by: string;
  /** The crossed field's values, most frequent first — the columns. */
  columns: Array<{ value: string; items: number }>;
  /** Per field: each answer with its total and how many items said it together with each column value. */
  tables: Record<string, Array<{ value: string; items: number; by: Array<{ value: string; items: number }> }>>;
  /** Items that gave no value for the crossed field (left out of the tables). */
  without_value: number;
}

/** `byMonth`: every value counted per calendar month (UTC) of each item's date. */
export interface KnowledgeAnalysisByMonth {
  months: Array<{ month: string; items: number }>;
  fields: Record<string, Array<{ value: string; items: number; months: Array<{ month: string; items: number }> }>>;
  undated: number;
}

export interface KnowledgeStartAnalysisParams extends Omit<KnowledgeAnalyzeParams, 'dryRun'> {
  /** Stop starting new batches once the real spend reaches this (USD). */
  budgetUsd?: number;
}

/** A background analysis (`startAnalysis`), as `getAnalysis` returns it. Kept 7 days. */
export interface KnowledgeAnalysisState {
  id: string;
  /** "stopped": it reached its budget. */
  status: 'queued' | 'running' | 'done' | 'cancelled' | 'stopped' | 'failed';
  question: string;
  fields: string[];
  total_items: number;
  estimate: KnowledgeAnalysis['estimate'] | null;
  progress: {
    batches_done: number;
    batches_total: number;
    items_total: number;
    tokens_in: number;
    tokens_out: number;
    /** What it really cost so far, from the tokens the model reported. */
    spent_usd: number;
    model?: string;
  };
  /** Once it ends: the same as an `analyze` answer, covering what was read. */
  result: KnowledgeAnalysis | null;
  error: string | null;
  /** Set right after `cancelAnalysis` while the running batch finishes. */
  cancel_requested?: boolean;
  notes?: string[];
  created_at: string;
  updated_at: string;
}

export interface KnowledgeAnalysis {
  question: string;
  fields: string[];
  total_items: number;
  analyzed: number;
  estimate: { items: number; batches: number; model: string; input_tokens: number; output_tokens: number; usd: number };
  results: Array<{ id: string; label: string; at: string | null; values: Record<string, string[]> }>;
  /** Per field: each value with the number of items that said it, most frequent first. */
  aggregates: Record<string, Array<{ value: string; items: number }>>;
  /** Only with `crossBy`. */
  cross?: KnowledgeAnalysisCross;
  /** Only with `byMonth`. */
  by_month?: KnowledgeAnalysisByMonth;
  /** Only when some item fit none of a field's options: what the catch-all held, as short labels, counted. */
  others?: Record<string, Array<{ value: string; items: number }>>;
  notes: string[];
  /** What the run really cost, from the tokens the model reported. */
  spent?: { usd: number; tokens_in: number; tokens_out: number; model: string };
  /** Background runs: "cancelled" or "budget" when they ended before reading everything. */
  stopped?: 'cancelled' | 'budget' | null;
}

export interface KnowledgeMentionsParams {
  /** Need, Concern, Commitment, Product, Person, Organization, Location, Financial, Event. */
  entityType?: string;
  validFrom?: string;
  validTo?: string;
  contacts?: string[];
  limit?: number;
  /**
   * Conversation graphs: check each entity against the agent's own catalogue or the shared one
   * (exact name, else a model compares it with the closest records — a small cost on the LLM key).
   */
  compareWith?: 'agent' | 'shared';
  /** With compareWith: keep only what the catalogue has (true) or does not have, close ones included (false). */
  inCatalogue?: boolean;
}

/** How an entity compares with a catalogue (mentions with `compareWith`). */
export interface KnowledgeCatalogueMatch {
  /** "close": a product is near but something the request states differs — read `why`. */
  match: 'yes' | 'close' | 'no' | 'unknown';
  products: Array<{ name: string; values: Record<string, unknown> }>;
  why: string | null;
}

export interface KnowledgeMentions {
  total: number;
  results: Array<{
    uuid: string;
    name: string;
    type: string | null;
    summary: string | null;
    /** Distinct threads/documents that mention it. */
    items: number;
    contacts: number;
    mentions: number;
    /** With compareWith: true for "yes", false for "close"/"no", null when it could not be checked. */
    in_catalogue?: boolean | null;
    catalogue?: KnowledgeCatalogueMatch;
  }>;
  notes: string[];
}

/** A conversation thread for an agent's conversation graph. */
export interface ConversationThread {
  thread_id: string;
  /** Phone, WhatsApp JID (@s.whatsapp.net / @lid) or session id — stored only as a keyed hash. */
  contact: string;
  contact_name?: string;
  /** Other identifiers of the same person (e.g. the phone behind an @lid). */
  aliases?: string[];
  channel?: string;
  agent_name?: string;
  messages: Array<{ role: 'contact' | 'agent'; text: string; at: string }>;
}

export type KnowledgeSourceType = 'file' | 'sql' | 'rest' | 'composio';

export interface KnowledgeSource {
  id: string;
  type: KnowledgeSourceType;
  name: string;
  status: 'active' | 'paused' | 'error';
  /** Credentials are masked in responses. */
  config: Record<string, unknown>;
  document_count: number;
  created_at: string;
  updated_at: string;
}

export interface KnowledgeDocument {
  id: string;
  source_id: string;
  filename: string;
  mime_type: string;
  size_bytes: number;
  /** needs_mapping: a spreadsheet held until its columns are confirmed (knowledge.confirmSchema). */
  status: 'pending' | 'needs_mapping' | 'ingested' | 'skipped' | 'failed';
  error?: string | null;
  episode_count: number;
  /** Spreadsheets only: rows that reached the graph. */
  record_count?: number | null;
  created_at: string;
  ingested_at?: string | null;
}

export type KnowledgeColumnType = 'text' | 'number' | 'date';

export interface KnowledgeColumnMapping {
  /** Header as written in the file — send it back unchanged. */
  header: string;
  /** Attribute name on the stored row (max 64 chars). */
  field: string;
  type?: KnowledgeColumnType;
  include?: boolean;
  /** Read-only: share of rows with a value (0–1). */
  filled?: number | null;
  /** Read-only: example values. */
  samples?: string[];
  invalid_count?: number;
  invalid_samples?: string[];
}

/** How a spreadsheet is read. GraphOS proposes one on upload and holds the file until it is confirmed. */
export interface KnowledgeTabularSchema {
  filename: string;
  headers: string[];
  columns: KnowledgeColumnMapping[];
  /** Field that names each row. */
  name_field: string | null;
  entity_type: string;
  confirmed: boolean;
  /** Why it still needs confirmation; "drift" means the file's columns changed. */
  reason?: 'missing' | 'unconfirmed' | 'drift' | null;
  row_count?: number | null;
  sheet?: string | null;
  sheets?: string[];
  duplicate_count?: number;
  conflicting_count?: number;
  duplicates?: Array<Record<string, unknown>>;
}

export interface KnowledgeSchemaConfirmation {
  /** Every column of the proposal, edited. Field names of included columns must be unique. */
  columns: Array<Pick<KnowledgeColumnMapping, 'header' | 'field' | 'type' | 'include'>>;
  /** Must be the field of an included column. */
  name_field: string;
  /** What each row is: Product (default), Property, Service… */
  entity_type?: string;
}

export interface KnowledgeExactValue {
  asked: string;
  found: boolean;
  /** The stored item that matched. */
  name?: string;
  values?: Record<string, unknown>;
  /** Several items matched: their names. */
  candidates?: string[];
}

export interface KnowledgeRecord {
  uuid: string | null;
  name: string | null;
  values: Record<string, unknown>;
}

export interface KnowledgeRecords {
  columns: string[];
  rows: KnowledgeRecord[];
  total: number;
}

export interface KnowledgeRecordsQuery {
  /** Entity type, e.g. Product. */
  label?: string;
  /** Search by name. */
  q?: string;
  limit?: number;
  offset?: number;
}

export interface KnowledgeJob {
  id: string;
  source_id: string;
  status: 'queued' | 'running' | 'completed' | 'failed';
  stats: { total?: number; ingested?: number; skipped?: number; failed?: number };
  error?: string | null;
  created_at: string;
  finished_at?: string | null;
}

export interface KnowledgeManualEntry {
  id: string;
  statement: string;
  valid_from?: string | null;
  valid_until?: string | null;
  status: 'processing' | 'scheduled' | 'active' | 'expired' | 'failed';
  error?: string | null;
  /** Who declared the fact: a user in the dashboard or an agent with write access. */
  origin?: 'user' | 'agent';
  /** Id of the agent that wrote it (when origin is "agent"). */
  origin_agent_id?: string | null;
  created_at: string;
}

export interface KnowledgeGraphNode {
  id: string;
  name: string;
  degree: number;
  type?: string | null;
  kind?: string;
}

export interface KnowledgeGraphEdge {
  id?: string | null;
  source: string;
  target: string;
  fact?: string | null;
  valid_at?: string | null;
  invalid_at?: string | null;
  kind?: string;
}

export interface KnowledgeGraph {
  nodes: KnowledgeGraphNode[];
  edges: KnowledgeGraphEdge[];
}

export interface KnowledgeEntityDetail {
  uuid: string;
  name?: string | null;
  summary?: string | null;
  facts: Array<{
    fact?: string | null;
    valid_at?: string | null;
    invalid_at?: string | null;
    related?: string | null;
    related_uuid?: string | null;
  }>;
}

export interface KnowledgeUsage {
  totals: {
    sources: number;
    documents: number;
    storage_bytes: number;
    episodes: number;
    manual_entries: number;
  };
  this_month: {
    period: string;
    episodes: number;
    queries: number;
    /** Estimate of what OpenAI bills to the account's own key (BYOK). */
    estimated_cost_usd?: number;
    tokens?: { llm_input: number; llm_output: number; embeddings: number };
  };
  monthly: Array<{ period: string; queries: number; episodes: number; estimated_cost_usd?: number }>;
  limits: { monthly_episode_limit: number | null; remaining_this_month: number | null };
  /** Present when the account runs on the platform trial key (no own OpenAI key). */
  trial?: {
    active: boolean;
    episodes_included: number;
    episodes_used_total: number;
    remaining: number;
  } | null;
}

export interface KnowledgeSourceCreateParams {
  type: KnowledgeSourceType;
  name: string;
  config?: Record<string, unknown>;
}

export interface KnowledgeManualCreateParams {
  statement: string;
  valid_from?: string;
  valid_until?: string;
}

// ── Analysis and diagnostics ────────────────────────────────────────────────
//
// Every one of these carries a `notes` array. It is not decoration: it says
// when people could not be counted, when only a subset was analysed, or when a
// check did not run. Surface it wherever you surface the figures — a number
// without its caveat is the one that gets quoted.

export type SummaryBucket = 'day' | 'week' | 'month';

export interface OperationSummary {
  agentId: string;
  /** The agent these results belong to (null for "all"). Check it is the one you meant. */
  agentName: string | null;
  range: { from: string; to: string; days: number };
  totals: {
    messages: number;
    incoming: number;
    outgoing: number;
    errors: number;
    /** Incoming messages fired by the agent's own scheduled tasks, not by a person. */
    scheduledRuns: number;
  };
  people: {
    distinct: number;
    avgMessagesPerPerson: number | null;
    /** Messages with no sender id — see `notes`. */
    unattributedMessages: number;
    top: Array<{ contact: string; messages: number; firstAt: string; lastAt: string }>;
  };
  bucket: SummaryBucket;
  series: Array<{
    bucket: string;
    incoming: number;
    outgoing: number;
    people: number;
    responseMs: { avg: number; p50: number; samples: number } | null;
  }>;
  /** Agent replies per person, as the raw histogram: group it however you need. */
  depth: {
    noReplyPeople: number;
    perPerson: { avg: number; p50: number; p75: number; p90: number; max: number } | null;
    histogram: Array<{ replies: number; people: number }>;
  };
  /** Hour of day in UTC. */
  perHour: Array<{ hour: number; incoming: number }>;
  channels: Array<{ channel: string; messages: number }>;
  responseTimeMs: { avg: number; p50: number; p95: number; samples: number } | null;
  errors: { count: number; samples: string[] };
  /**
   * Only when agentId is "all" (the organization summary's default): the same
   * figures split by agent, busiest first.
   */
  agents?: AgentBreakdown[];
  truncated: boolean;
  notes: string[];
}

/** One agent's share of an "all" summary, counted like `totals`. */
export interface AgentBreakdown {
  agentId: string;
  agentName: string | null;
  /** Incoming plus successful replies. Failed replies are in `errors`. */
  messages: number;
  incoming: number;
  /** Successful replies only. */
  outgoing: number;
  errors: number;
  lastAt: string;
}

export interface TranscriptMessage {
  role: 'customer' | 'agent';
  content: string;
  at: string;
}

export interface Conversation {
  sessionId: string;
  contact: string;
  /** A scheduled run of the agent, not a person. */
  isScheduledTask: boolean;
  messages: TranscriptMessage[];
  messageCount: number;
  firstAt: string;
  lastAt: string;
  /** Cut to fit the character budget: the opening and the ending are kept. */
  truncated: boolean;
  /** Messages left out of the middle when `truncated`. */
  omittedMessages: number;
}

export interface ConversationsResult {
  agentId: string;
  /** The agent these results belong to (null for "all"). Check it is the one you meant. */
  agentName: string | null;
  range: { from: string; to: string };
  conversations: Conversation[];
  pagination: Pagination;
  notes: string[];
}

/** Whose messages a search looks in. Default `customer`. */
export type SearchRole = 'customer' | 'agent' | 'any';

export interface ConversationSearchResult {
  agentId: string;
  /** The agent these results belong to (null for "all"). Check it is the one you meant. */
  agentName: string | null;
  range: { from: string; to: string };
  /** Whose messages were searched. */
  role: SearchRole;
  /** Counts are per term; a conversation matching two terms is counted in both. */
  terms: Array<{ term: string; conversations: number; messages: number; sessionIds: string[] }>;
  /** De-duplicated: every conversation that matched at least one term. */
  matches: Array<{
    sessionId: string;
    contact: string;
    isScheduledTask: boolean;
    terms: string[];
    messages: number;
    lastAt: string;
    snippets: string[];
  }>;
  notes: string[];
}

export interface AnalysisField {
  /** Short identifier; becomes a column and a frequency table. */
  name: string;
  description: string;
}

export interface ConversationAnalysisParams {
  question: string;
  fields: AnalysisField[];
  from?: string;
  to?: string;
  sessionIds?: string[];
  /** Ceiling on conversations read. Default 40, max 200. Higher costs more. */
  maxConversations?: number;
  includeScheduledTasks?: boolean;
}

export interface ConversationAnalysis {
  agentId: string;
  /** The agent these results belong to (null for "all"). Check it is the one you meant. */
  agentName: string | null;
  range: { from: string; to: string };
  question: string;
  fields: string[];
  analyzed: number;
  totalInRange: number;
  results: Array<{ sessionId: string; contact: string; values: Record<string, string[]> }>;
  /** Per field: value → how many distinct conversations gave it. */
  aggregates: Record<string, Array<{ value: string; conversations: number }>>;
  notes: string[];
}

export interface AgentIntegrations {
  agentId: string;
  agentName: string;
  toolkits: string[];
  pinned: Array<{ toolkit: string; connectedAccountId: string; label: string | null; hasServer: boolean }>;
  selectedActions: number;
  /** Null when Composio could not be reached — which is NOT the same as disconnected. */
  connections: Array<{ id: string; toolkit: string | null; status: string; label: string | null }> | null;
  perToolkit: Array<{
    toolkit: string;
    pinnedAccountId: string | null;
    connectionStatus: string | null;
    ok: boolean | null;
  }>;
  /** Real problems. */
  issues: string[];
  /** Caveats about the checks themselves — e.g. Composio could not be reached. */
  notes: string[];
}

export interface AgentChannels {
  agentId: string;
  agentName: string;
  status: string;
  input: { type: string | null; endpointUrl: string | null };
  output: { type: string | null; target: string | null };
  whatsapp: {
    assigned: boolean;
    deviceId: string | null;
    deviceName: string | null;
    /** Stored flag; can be stale. Prefer `liveState`. */
    isConnectedFlag: boolean | null;
    /**
     * Live state from the connection server: `"open"` is connected, `"not_found"` means the
     * instance no longer exists (the number is not linked). Null when the probe did not run.
     */
    liveState: string | null;
    liveCheck: 'ok' | 'failed' | 'skipped';
    /** Why the live check failed (timeout, credentials refused, server error); null unless `liveCheck` is `"failed"`. */
    liveError: string | null;
    /** When the stored connection record was last written (the webhook rewrites it on every connect / disconnect). */
    flagUpdatedAt: string | null;
    phoneNumber: string | null;
    sessionId: string | null;
    lastInboundAt: string | null;
  };
  sharedLink: {
    exists: boolean;
    isActive: boolean | null;
    expiresAt: string | null;
    expired: boolean | null;
    requestCount: number | null;
    maxRequests: number | null;
  };
  /** Real problems. */
  issues: string[];
  /** Caveats about the checks themselves — e.g. the live WhatsApp probe could not run. */
  notes: string[];
}

export interface ConversationListParams {
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
  maxCharsPerConversation?: number;
  /** Read exactly these threads (e.g. from a search). An empty list is ignored — see `notes`. */
  sessionIds?: string[];
  includeScheduledTasks?: boolean;
  /**
   * A specific customer, by name or phone (case- and accent-insensitive).
   * Names are not message text, so `searchConversations` cannot find a person — use this.
   */
  contact?: string;
}

export interface ConversationSearchParams {
  terms: string[];
  from?: string;
  to?: string;
  limit?: number;
  includeScheduledTasks?: boolean;
  /**
   * Whose messages to search. Default `customer` — right for demand questions,
   * where the agent mentioning a product must not count as someone asking for it.
   */
  role?: SearchRole;
}

export interface SummaryParams {
  from?: string;
  to?: string;
  bucket?: SummaryBucket;
}

/** What was deleted about one contact, or would be (`contacts.preview`). */
export interface ForgetContactResult {
  dryRun: boolean;
  /** False when a service did not answer (named in `failed`): the history was kept, call again. */
  complete: boolean;
  agents: Array<{ id: string; name: string; messages: number }>;
  deleted: {
    messages: number;
    calls: number;
    /** Conversations in the agents' working memory. */
    memories: number;
    whatsappMessages: number;
    /** Passages the agents had learned. Null in a preview: only known when it is done. */
    learned: number | null;
    workflowRuns: number;
  };
  failed: string[];
  /** What the platform cannot delete: other apps, an external log, Twilio, backups. */
  remaining: Array<{ code: string; detail: string }>;
}

export interface OrganizationSummaryParams extends SummaryParams {
  /** A specific agent within the organization, or "all". */
  agentId?: string;
}

// ─── Actions (what the agent's app calls actually did) ──────────────────

export interface AgentActionTool {
  tool: string;
  /** composio | mcp | custom | image | unknown */
  via: string;
  server: string;
  calls: number;
  ok: number;
  errors: number;
  /** Percent. */
  errorRate: number;
  avgMs: number | null;
  lastCallAt: string;
  lastErrorAt: string | null;
  topErrors: Array<{ error: string; count: number }>;
  recentIds: Array<{ at: string; ids: Record<string, string> }>;
}

/**
 * Every tool call the agent made, with the app's real answer. "ok" means the
 * app's API accepted the call — not proof of what the app did afterwards.
 * Recorded from `loggingSince` on; read `notes`.
 */
export interface AgentActions {
  agentId: string;
  agentName: string;
  range: { from: string; to: string };
  totals: { messagesWithActions: number; calls: number; ok: number; errors: number };
  tools: AgentActionTool[];
  recentErrors: Array<{ at: string; tool: string; error: string; sessionId: string | null }>;
  loggingSince: string | null;
  notes: string[];
}

export interface AgentActionsParams {
  from?: string;
  to?: string;
  /** Only actions whose name contains this text. */
  tool?: string;
}

// ─── Test runs ──────────────────────────────────────────────────────────

export interface TestCaseSpec {
  name: string;
  /** What the test customer says, turn by turn (max 5). {{name}} {{phone}} {{email}} take `identity`. */
  turns: string[];
  /** What the agent should do or say, including the app action it should perform. */
  expected: string;
}

export interface TestRunParams {
  /** Up to 15. */
  cases: TestCaseSpec[];
  identity?: { name?: string; phone?: string; email?: string };
}

export interface TestRunStarted {
  /** The `test_run` artifact the results fill in. Poll `artifacts.get()` until `status` is "done". */
  artifactId: string;
  cases: number;
}

// ─── Artifacts ──────────────────────────────────────────────────────────

export type ArtifactKind = 'report' | 'operation_report' | 'test_run' | 'prompt_change' | (string & {});
export type ArtifactStatus = 'ready' | 'running' | 'done' | 'interrupted' | 'failed' | 'archived' | (string & {});
export type ArtifactFormat = 'number' | 'percent' | 'ms' | 'text' | 'date';
export interface SourceRef { ref: string; path?: string }

export type ArtifactBlock =
  | { type: 'heading'; text: string; level?: 1 | 2 | 3 }
  | { type: 'text'; markdown: string }
  | { type: 'callout'; tone: 'info' | 'success' | 'warning' | 'error'; text: string }
  | { type: 'kpis'; items: Array<{ label: string; value?: string | number; source?: SourceRef; format?: ArtifactFormat; hint?: string }> }
  | { type: 'table'; title?: string; columns: Array<{ key: string; label: string; align?: 'left' | 'right' | 'center'; format?: ArtifactFormat }>; rows?: Array<Record<string, unknown>>; source?: SourceRef; quiet?: string[] }
  /** `horizontal`: bars drawn sideways, for categories with long names. */
  | { type: 'chart'; title?: string; kind: 'bar' | 'line' | 'area'; x: string; y: string[]; yLabels?: string[]; horizontal?: boolean; quiet?: string[]; rows?: Array<Record<string, unknown>>; source?: SourceRef }
  | { type: 'excerpt'; title?: string; contact?: string; messages: Array<{ role: 'customer' | 'agent'; content: string; at?: string }> }
  | { type: 'test_results'; title?: string; cases: Array<{ name: string; input: string; expected: string; answer?: string; verdict: 'pass' | 'fail' | 'partial' | 'error' | 'pending'; reason?: string; actions?: Array<{ tool: string; ok: boolean; error?: string; ids?: Record<string, string> }>; secs?: number }> }
  | { type: 'diff'; label?: string; before: string; after: string }
  | { type: 'divider' };

export type ArtifactSourceTool =
  | 'operation_summary' | 'organization_summary' | 'actions' | 'search' | 'conversations'
  | 'integrations' | 'channels' | 'analysis';

export interface ArtifactSourceSpec {
  tool: ArtifactSourceTool;
  args?: Record<string, unknown>;
}

export interface ArtifactSummary {
  id: string;
  rootId: string | null;
  version: number;
  kind: ArtifactKind;
  title: string;
  status: ArtifactStatus;
  agentId: string | null;
  shared: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Artifact {
  id: string;
  rootId: string | null;
  version: number;
  isLatest: boolean;
  kind: ArtifactKind;
  title: string;
  status: ArtifactStatus;
  agentId: string | null;
  blocks: ArtifactBlock[];
  /** `sources`: each resolved source ({ ok, status, payload | message }); `sourceSpecs`: what was asked for. */
  data: Record<string, unknown> | null;
  shareToken: string | null;
  shareRedact: boolean;
  shareExpiresAt: string | null;
  createdAt: string;
  updatedAt: string;
  versions?: Array<{ id: string; version: number; createdAt: string; isLatest: boolean }>;
}

export type ArtifactCreateParams =
  | {
      title: string;
      blocks: ArtifactBlock[];
      /** Resolved on the server as you; blocks point into them with `source: { ref, path }`. */
      sources?: Record<string, ArtifactSourceSpec>;
      kind?: ArtifactKind;
      agentId?: string;
      /** Make it a new version of this artifact. */
      parentId?: string;
    }
  | {
      /** A report the server composes. */
      template: 'operation_report';
      agentId: string;
      /** Default: the previous calendar month. */
      from?: string;
      to?: string;
      /** Default 'en'. */
      lang?: 'en' | 'es';
      title?: string;
    };

export interface ArtifactShare {
  token: string;
  redact: boolean;
  expiresAt: string | null;
}

// ── Voice (phone calls) ─────────────────────────────────────────────────────

/** An agent's phone line. Twilio and the number are set up once in the console. */
export interface VoiceLine {
  agentId: string;
  /** Only in `voice.lines()`. */
  agentName?: string;
  phoneNumber: string;
  /** false = paused: callers hear that the number is not available. */
  enabled: boolean;
  language: string;
  /** Provider voice id. */
  voice: string;
  /** Catalog name; null for a voice outside the catalog. */
  voiceName: string | null;
  greeting: string;
  transferEnabled: boolean;
  outboundPurpose: string;
  /** Every setting, as the console shows it — only from getLine / updateLine. Secrets are reported as set, never returned. */
  config?: VoiceLineConfig;
}

export interface VoiceTransferHours {
  enabled?: boolean;
  timezone?: string;
  /** 0 = Sunday. */
  days?: number[];
  /** HH:mm */
  from?: string;
  to?: string;
}

/** Office hours, HH:mm. */
export interface VoiceTimeRange {
  from: string;
  to: string;
}

/**
 * When the agent answers incoming calls (to the number and from the PBX). Off = always.
 * Outside it, calls are refused before they are answered: no cost, the caller hears busy.
 * Turning it off keeps the hours and closed days.
 */
export interface VoiceSchedule {
  enabled?: boolean;
  /** "outside" = only outside office hours and on closed days; "inside" = only during office hours. */
  answer?: 'outside' | 'inside';
  /** IANA zone, e.g. Europe/Madrid. */
  timezone?: string;
  /** 7 lists, Sunday first, of up to 2 ranges each; [] = closed that day. Replaces the week. */
  week?: VoiceTimeRange[][];
  /** Holidays, every year: "MM-DD" or "MM-DD/MM-DD". The office is closed all day. Replaces the list. */
  closedDays?: string[];
}

export interface VoiceLineConfig {
  language: string;
  outboundGreeting: string;
  hints: string[];
  llm: { provider: string; model: string; reasoningEffort: string };
  transfer: { enabled: boolean; numbers: string[]; timeoutSec: number; whisper: boolean; fallback: 'ai' | 'hangup'; hours: VoiceTransferHours };
  schedule: Required<VoiceSchedule>;
  outbound: { purpose: string; triggerUrlSet: boolean };
  postCall: {
    whatsapp: { enabled: boolean; deviceId: string; to: string[]; toCaller: boolean };
    crmNote: { enabled: boolean };
    webhook: { enabled: boolean; url: string; secretSet: boolean };
    email: { enabled: boolean; to: string[] };
  };
  webCall: { enabled: boolean };
  sip: { enabled: boolean; countryCode: string; address: string; credentialsSet: boolean; auth: 'credentials' | 'ip'; allowedIps: string[] };
}

export interface VoiceLineUpdate {
  enabled?: boolean;
  /** Show or hide the call button on the agent's shared link and embed (creates/removes the pieces in your Twilio account). */
  webCall?: { enabled: boolean };
  voiceGender?: 'female' | 'male' | null;
  alternateVoices?: Array<string | { voice: string; gender?: 'female' | 'male' | null; greeting?: string | null }>;
  email?: { enabled?: boolean; to?: string[] };
  outboundGreeting?: string;
  /** es-MX, en-US… or "multi" (automatic; needs ElevenLabs voices). */
  language?: string;
  /** Words the transcription should expect. */
  hints?: string[];
  llm?: { provider?: string; model?: string; reasoningEffort?: 'none' | '' | 'minimal' | 'low' | 'medium' | 'high' };
  transfer?: { enabled?: boolean; numbers?: string[]; timeoutSec?: number; whisper?: boolean; fallback?: 'ai' | 'hangup'; hours?: VoiceTransferHours };
  /** When the agent answers incoming calls. */
  schedule?: VoiceSchedule;
  outbound?: { purpose?: string };
  postCall?: {
    whatsapp?: { enabled?: boolean; deviceId?: string; to?: string[]; toCaller?: boolean };
    crmNote?: { enabled?: boolean };
    /** secret is write-only. */
    webhook?: { enabled?: boolean; url?: string; secret?: string };
    email?: { enabled?: boolean; to?: string[] };
  };
  /**
   * Calls from the customer's PBX or phone provider; then sipCredentials().
   * `auth: 'ip'` accepts calls from `allowedIps` only (IPv4 or a.b.c.d/nn), for providers
   * that send no user, like Zadarma. The SIP address stays the same.
   */
  sip?: { enabled?: boolean; countryCode?: string; auth?: 'credentials' | 'ip'; allowedIps?: string[] };
  /** Catalog id (`el-cristina`), name (`Cristina`) or an ElevenLabs voice id. */
  voice?: string;
  greeting?: string;
  /** E.164 number already in your Twilio account. Creates the line if the agent has none. */
  phoneNumber?: string;
}

export interface VoiceCallParams {
  agentId: string;
  /** E.164, e.g. +525512345678. */
  to: string;
  /** Context for the agent, e.g. `{ nombre: 'Ana', cita: 'martes 10:00' }`. */
  variables?: Record<string, unknown>;
}

export interface VoiceCallStarted {
  callSid: string;
  status: string;
  from: string;
  to: string;
}

export interface VoiceTranscriptTurn {
  role: 'user' | 'assistant' | 'system';
  content: string;
  interrupted?: boolean;
}

export interface VoiceCall {
  callSid: string;
  agentId?: string;
  /** `processing` while the call is live. */
  status: 'processing' | 'success' | 'error';
  /** Twilio's final state: completed, no-answer, busy, failed, canceled. */
  callStatus: string | null;
  direction: 'inbound' | 'outbound' | null;
  from: string | null;
  to: string | null;
  durationSec: number | null;
  /** Talk time with the AI — what is billed. */
  aiSeconds: number | null;
  credits: number;
  outcome: string | null;
  summary: string | null;
  transferred: boolean;
  startedAt: string;
  /** Only from `voice.getCall()`. */
  transcript?: VoiceTranscriptTurn[];
}

export interface Voice {
  id: string;
  name: string;
  gender: 'female' | 'male';
  accent: 'mx' | 'latam' | 'es';
  provider: 'ElevenLabs' | 'Google' | 'Amazon';
  voice: string;
  locale: string;
  style: string;
  recommended: boolean;
}

export interface VoicePricing {
  blockSeconds: number;
  creditsPerBlock: number;
  creditsPerMinute: number;
  billedOn: string;
}

// ---------- Panels ----------

export type PanelEventType = 'message.received' | 'message.sent' | 'message.status' | 'connection.update';

export interface PanelSubscription {
  deviceId: string;
  url: string;
  /** Verifies the signature of every delivery. Stable for the device. */
  secret: string;
  events: PanelEventType[];
  /**
   * How the device works while subscribed. "inbox": people answer through the
   * panel — the device had no agent and is reserved for the panel. "agent": a
   * Mind2Flow agent (or crew) answers; the panel follows along and can write too.
   */
  mode: PanelDeviceMode;
  /** The agent that answers, in agent mode (null when a crew does). */
  agent: PanelDeviceAgent | null;
}

export type PanelDeviceMode = 'inbox' | 'agent';

export interface PanelDeviceAgent {
  id: string;
  name: string;
  /** "active" while it answers; see `agents.pause()` and `agents.resume()`. */
  status: string;
}

export type PanelMessageType =
  | 'text' | 'image' | 'video' | 'audio' | 'document' | 'sticker'
  | 'location' | 'contact' | 'reaction' | 'unknown';

export interface PanelMedia {
  /** The file's bytes, when available. */
  base64?: string;
  /** True when the file was too large to embed. */
  omitted?: boolean;
  /** Instead of `base64`, for a message that was sent by URL. */
  url?: string;
  mimeType?: string;
  fileName?: string;
  seconds?: number;
  width?: number;
  height?: number;
}

export interface PanelMessage {
  /** WhatsApp message id. The same id comes back in `message.status` events. */
  id: string;
  fromMe: boolean;
  /** The other party: who wrote (received) or who it was sent to (sent). */
  contact: { jid: string; phone: string | null; name: string | null; isGroup: boolean };
  type: PanelMessageType;
  text: string | null;
  media?: PanelMedia;
  location?: { latitude: number; longitude: number; name?: string; address?: string };
  reaction?: { emoji: string; messageId: string | null };
  sharedContact?: { name: string | null; vcard: string | null };
  /** Id of the message this one replies to. */
  quotedMessageId?: string;
  /**
   * Group messages only (`contact.isGroup`): who wrote it — `contact` is the
   * group. WhatsApp addresses group members by an @lid; `phone` is set only
   * when WhatsApp gives it, so recognise people by `lid`. On our own group
   * messages it is the number itself: that is how you learn its lid.
   */
  participant?: PanelParticipant;
  /** Ids (usually @lid) the message @mentions — compare with `PanelGroupList.me.lid`. */
  mentions?: string[];
  /** Unix seconds. */
  timestamp: number | null;
}

export interface PanelParticipant {
  /** As WhatsApp addressed them: an @lid or a phone JID. */
  jid: string;
  lid: string | null;
  /** Digits, when WhatsApp gave the phone. */
  phone: string | null;
  /** Profile name; null on our own messages. */
  name: string | null;
}

/** A member as the group lists it. */
export interface PanelGroupMember {
  jid: string;
  lid: string | null;
  phone: string | null;
  admin: 'admin' | 'superadmin' | null;
}

export interface PanelGroup {
  /** Ends in @g.us. */
  jid: string;
  name: string;
  size: number;
  participants: PanelGroupMember[];
}

export interface PanelGroupList {
  /** The device's own number; `lid` is what @mentions of it carry in groups (null until a group lists it). */
  me: { jid: string | null; phone: string | null; lid: string | null };
  groups: PanelGroup[];
}

/** A message for a group: a text, or an image, video, document or audio (same fields as PanelSendParams). */
export interface PanelGroupSendParams {
  /** Default 'text'. */
  messageType?: 'text' | 'image' | 'video' | 'document' | 'audio';
  /** The text; for image, video and document, an optional caption. */
  message?: string;
  /** Public http(s) URL of the file. */
  mediaUrl?: string;
  /** The file as base64 (alternative to mediaUrl). */
  mediaData?: string;
  /** Required for image, video and document (e.g. "image/png", "application/pdf"). */
  mimeType?: string;
  /** Shown for documents; taken from the URL, else the mime type, when omitted. */
  fileName?: string;
}

export interface PanelGroupTypingResult {
  groupJid: string;
  typing: boolean;
  /** How long it shows; 0 when stopped. */
  seconds: number;
}

export interface PanelGroupSendResult {
  groupJid: string;
  /** WhatsApp id of the sent message. */
  messageId: string | null;
}

export type PanelMessageStatus = 'pending' | 'sent' | 'delivered' | 'read' | 'played' | 'failed' | 'deleted' | 'unknown';

/** Body of a webhook delivery. Which of message / status / connection is set follows `type`. */
export interface PanelEvent {
  type: PanelEventType;
  deviceId: string;
  /** "baileys" (QR) or "cloud" (official Cloud API). */
  channel: string;
  occurredAt: string;
  message?: PanelMessage;
  /** `error`: on a failed message, the reason the gateway gave (Cloud API numbers). */
  status?: { messageId: string; contactJid: string | null; fromMe: boolean; state: PanelMessageStatus; raw: string; error?: string };
  connection?: { state: string };
  /**
   * True on a message recovered after a gap instead of seen live. It may
   * repeat one already delivered: deduplicate on `message.id`.
   */
  replayed?: true;
  /** The gateway's original payload, without media bytes. */
  raw: unknown;
}

export interface PanelSendParams {
  /** Recipient in international format with its "+" (e.g. "+573211234567"). Mexican mobiles as "+52" + 10 digits, not "+521…". */
  phoneNumber: string;
  messageType?: 'text' | 'image' | 'video' | 'audio' | 'document' | 'template';
  /** Text, or the caption of a media message. */
  message?: string;
  mediaUrl?: string;
  /** Media as base64 (alternative to mediaUrl). */
  mediaData?: string;
  /** Required for media messages. */
  mimeType?: string;
  /** Official Cloud API numbers only. */
  template?: { name: string; language: string; values?: Record<string, string>; components?: unknown[] };
}

export interface PanelSendResult {
  messageType: string;
  /** The gateway's answer; for QR numbers `key.id` is the WhatsApp message id. */
  payload: unknown;
}

// ---------------------------------------------------------------------------
// An agent's own documents
// ---------------------------------------------------------------------------

export type AgentDocumentIngestStatus = 'pending' | 'processing' | 'completed' | 'failed' | 'needs_mapping' | 'unknown';

/** A document an agent holds as its own; its text lives in the agent's private graph. */
export interface AgentDocument {
  id: string;
  name: string;
  size: number;
  charCount: number;
  pageCount?: number | null;
  uploadedAt: string;
  graphosSourceId?: string | null;
  graphosDocumentId?: string | null;
  /** failed: see ingestError — the agent keeps answering from the document's text meanwhile. */
  ingestStatus: AgentDocumentIngestStatus;
  ingestError: string | null;
}

export interface AgentDocumentUsage {
  totalSize: number;
  totalChars: number;
  maxSize: number;
  maxChars: number;
}

// ---------------------------------------------------------------------------
// Apps (Composio)
// ---------------------------------------------------------------------------

/** How an app connects: a sign-in link, a key, the account's own OAuth app, not at all, or as an MCP server. */
export type AppConnectionMethod = 'sign_in' | 'credentials' | 'own_app' | 'not_supported' | 'mcp';

export interface CatalogApp {
  slug: string;
  name: string;
  description?: string;
  connection: AppConnectionMethod;
  logo?: string;
  [key: string]: unknown;
}

export interface AppSearchResult {
  apps: CatalogApp[];
  total: number;
  notes?: string[];
  [key: string]: unknown;
}

export interface AppConnection {
  id: string;
  toolkit: string | null;
  /** ACTIVE works; INITIATED means a sign-in link was created but not completed. */
  status: string;
  createdAt: string | null;
  alias: string | null;
  label: string | null;
}

export interface AppConnectLink {
  /** Open this in a browser to sign in to the app. */
  redirectUrl: string;
  connectedAccountId: string | null;
  expiresAt: string | null;
  toolkit: string;
}

export interface AgentAppsParams {
  /** The full list of app slugs; replaces the agent's current one. */
  toolkits: string[];
  /** Actions to enable (max 128). Omit to keep the current selection. */
  selectedActions?: string[];
  /** Use one specific account per app (universal agents only). Omit to keep current pins; [] removes them. */
  pinned?: Array<{ toolkit: string; connectedAccountId: string }>;
}

export interface AgentAppsResult {
  /** What is stored on the agent (toolsConfig.knowledgebase.composio). */
  apps: Record<string, unknown>;
  /** Anything that could not be set up. Empty when every app is ready. */
  warnings: string[];
  /** The live check, as agents.integrations() returns it. */
  integrations: AgentIntegrations | null;
}

// ---------------------------------------------------------------------------
// Shared link and website embed
// ---------------------------------------------------------------------------

export interface ShareLinkConfig {
  isActive: boolean;
  maxRequests: number | null;
  requestCount?: number;
  createdAt?: string;
  expiresAt?: string | null;
}

export interface ShareLink {
  agentId: string;
  hasShareLink: boolean;
  shareToken: string | null;
  /** The public chat page (on the account's verified custom domain when it has one). */
  url: string | null;
  config: ShareLinkConfig | null;
  /** Whether the page shows the call button. */
  webCall: boolean;
}

export interface ShareLinkCreateParams {
  maxRequests?: number | null;
  expiresAt?: string | null;
  /** Needed when a link exists: the old URL and every embed using it stop working. */
  regenerate?: boolean;
}

export interface ShareLinkUpdateParams {
  isActive?: boolean;
  maxRequests?: number | null;
  expiresAt?: string | null;
}

export interface EmbedOptions {
  mode?: 'bubble' | 'inline';
  lang?: 'es' | 'en';
  theme?: 'light' | 'dark';
  /** #rrggbb; defaults to the account's brand colour. */
  color?: string;
}

export interface EmbedCode {
  /** Paste before </body>. */
  snippet: string;
  url: string;
  mode: 'bubble' | 'inline';
  lang: 'es' | 'en';
  theme: 'light' | 'dark';
  color: string;
}

// ── Voice provisioning ──────────────────────────────────────────────────────

/** Money and irreversible changes need it: `{ confirm: true }`. */
export interface Confirmed { confirm: true }

export interface VoiceAccount {
  provider: string;
  accountSid: string;
  status: string;
  managed?: { plan: 'basic' | 'pro'; status: string; viaTenant: boolean };
  [key: string]: unknown;
}

export interface TwilioNumber {
  sid: string;
  phoneNumber: string;
  friendlyName: string;
  agentId: string | null;
  agentName: string | null;
  [key: string]: unknown;
}

export interface AvailableNumber {
  phoneNumber: string;
  friendlyName: string;
  locality: string;
  region: string;
}

export interface SipCredentials {
  enabled: boolean;
  countryCode: string;
  address: string;
  domain: string;
  username: string;
  password: string;
}

/** GET /voice/managed — plans, eligibility (a saved card), and the current plan. */
export type ManagedLineOffer = Record<string, unknown> & {
  available: boolean;
  eligible: boolean;
  reason: string;
  plans: Array<{ id: 'basic' | 'pro'; name: string; price: number; minutes: number; numbers: number }>;
  /** `numberAreas`: where the line has approved paperwork and so can buy regulated numbers, e.g. [{ country: 'MX', areaCode: '33' }]. */
  line: (Record<string, unknown> & { numberAreas?: ManagedNumberArea[] }) | null;
};

/** A country and area code a managed line has approved paperwork for (e.g. Mexico 33, Guadalajara). */
export interface ManagedNumberArea {
  country: string;
  areaCode: string;
}

// ---------------------------------------------------------------------------
// Linking WhatsApp (QR / pairing code) and the Meta Cloud API
// ---------------------------------------------------------------------------

export interface WhatsAppPairing {
  pairingId: string;
  method: 'qr' | 'code';
  /** PNG data URL — scan from WhatsApp → Linked devices → Link a device. Expires in ~20 s. */
  qr?: string;
  /** Type it in WhatsApp → Linked devices → Link with phone number. */
  pairingCode?: string;
  next: string;
}

export interface WhatsAppPairingStatus {
  connected: boolean;
  state: string;
  phoneNumber: string | null;
  profileName: string | null;
  /** True on the call that recorded the connection. */
  recorded?: boolean;
}

export interface WhatsAppLinkStatus {
  connected: boolean;
  /** baileys = QR / pairing code; cloud = Meta Cloud API; null = not linked. */
  channel: 'baileys' | 'cloud' | null;
  phoneNumber: string | null;
  state: string;
  profileName?: string | null;
  profilePictureUrl?: string | null;
  detail?: string;
}

export interface MetaInspection {
  inspectionId: string;
  numbers: Array<Record<string, unknown> & { id: string; displayPhoneNumber: string; linked: boolean }>;
  token: Record<string, unknown>;
  existingWebhook: Record<string, unknown> | null;
  [key: string]: unknown;
}

export interface MetaBusinessProfileUpdate {
  about?: string;
  description?: string;
  address?: string;
  email?: string;
  vertical?: string;
  websites?: string[];
  /** JPEG/PNG data URL. */
  picture?: string;
}

/** Whether Knowledge can index and search: the account's OpenAI key, and whether the graph holds it. */
export interface KnowledgeKeyStatus {
  /** The account has an OpenAI key the graph may use (its own, its tenant's, or a trial). */
  hasKey: boolean;
  provider: string;
  /**
   * Whether the knowledge service holds that key for the graph right now — what indexing and the
   * agents' graph searches use. Null when it could not be asked.
   */
  graphHasKey: boolean | null;
  /** Present when the two disagree or the service could not be asked: what it means and what fixes it. */
  note?: string;
}
