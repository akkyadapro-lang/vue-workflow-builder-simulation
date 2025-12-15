/**
 * Type Definitions for Vue Workflow Builder
 * 
 * This file contains all TypeScript interfaces and types used throughout
 * the workflow builder application.
 */

import type { Node, Edge } from '@vue-flow/core'
import type { Patch } from 'immer'

// ============================================================================
// CORE NODE TYPES
// ============================================================================

/** Available node types in the workflow */
export type NodeType = 'trigger' | 'action' | 'logic' | 'delay'

/** Types of triggers that can start a workflow */
export type TriggerType = 'manual' | 'webhook'

/** Types of actions that can be performed */
export type ActionType = 'http' | 'email' | 'sms'

/** Types of logic operations */
export type LogicType = 'condition' | 'transform'

/** HTTP methods for API requests */
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

// ============================================================================
// MOCK RESPONSE TYPES (For Frontend Simulation)
// ============================================================================

/** Mock response configuration for trigger nodes */
export interface MockTriggerResponse {
  /** JSON string representing the mock payload data */
  payload?: string
}

/** Mock response configuration for HTTP action nodes */
export interface MockHttpResponse {
  /** HTTP status code to simulate (e.g., 200, 404, 500) */
  statusCode: number
  /** JSON string representing the response body */
  responseBody?: string
  /** Whether the request should simulate a failure */
  shouldFail?: boolean
  /** Custom error message when shouldFail is true */
  errorMessage?: string
}

/** Mock response configuration for email action nodes */
export interface MockEmailResponse {
  /** Whether email delivery should simulate a failure */
  shouldFail?: boolean
  /** Custom error message when shouldFail is true */
  errorMessage?: string
}

/** Mock response configuration for SMS action nodes */
export interface MockSmsResponse {
  /** Whether SMS delivery should simulate a failure */
  shouldFail?: boolean
  /** Custom error message when shouldFail is true */
  errorMessage?: string
}

/** Mock response configuration for condition nodes */
export interface MockConditionResponse {
  /** The result the condition should return (true/false path) */
  result: boolean
}

// ============================================================================
// NODE CONFIGURATION SCHEMAS
// ============================================================================

/** Configuration for trigger nodes */
export interface TriggerConfig {
  triggerType: TriggerType
  /** URL endpoint for webhook triggers */
  webhookUrl?: string
  /** HTTP method for webhook triggers */
  webhookMethod?: HttpMethod
  /** Mock settings for simulation */
  mockResponse?: MockTriggerResponse
}

/** Configuration for HTTP request action nodes */
export interface HttpActionConfig {
  actionType: 'http'
  method: HttpMethod
  url: string
  /** Custom headers as key-value pairs */
  headers?: Record<string, string>
  /** Request body (JSON string) */
  body?: string
  /** Mock settings for simulation */
  mockResponse?: MockHttpResponse
}

/** Configuration for email action nodes */
export interface EmailActionConfig {
  actionType: 'email'
  recipient: string
  subject: string
  body: string
  /** Mock settings for simulation */
  mockResponse?: MockEmailResponse
}

/** Configuration for SMS action nodes */
export interface SmsActionConfig {
  actionType: 'sms'
  recipient: string
  message: string
  /** Mock settings for simulation */
  mockResponse?: MockSmsResponse
}

/** Union type for all action configurations */
export type ActionConfig = HttpActionConfig | EmailActionConfig | SmsActionConfig

/** Configuration for condition (if/else) logic nodes */
export interface ConditionConfig {
  logicType: 'condition'
  /** Field path to evaluate (e.g., "response.status") */
  field: string
  /** Comparison operator */
  operator: 'equals' | 'notEquals' | 'contains' | 'greaterThan' | 'lessThan'
  /** Value to compare against */
  value: string
  /** Mock settings for simulation */
  mockResponse?: MockConditionResponse
}

/** Configuration for transform logic nodes */
export interface TransformConfig {
  logicType: 'transform'
  /** Source field path */
  inputField: string
  /** Destination field path */
  outputField: string
  /** Transformation to apply */
  transformation: 'uppercase' | 'lowercase' | 'trim' | 'number' | 'json'
}

/** Union type for all logic configurations */
export type LogicConfig = ConditionConfig | TransformConfig

/** Configuration for delay nodes */
export interface DelayConfig {
  /** Duration value */
  duration: number
  /** Time unit for the duration */
  unit: 'seconds' | 'minutes' | 'hours' | 'days'
}

// ============================================================================
// WORKFLOW NODE & EDGE TYPES
// ============================================================================

/** Data structure for workflow nodes */
export interface WorkflowNodeData {
  /** Display label for the node */
  label: string
  /** Type of node (trigger, action, logic, delay) */
  nodeType: NodeType
  /** Node-specific configuration */
  config: TriggerConfig | ActionConfig | LogicConfig | DelayConfig | null
  /** Optional description */
  description?: string
  /** Whether the node has been configured */
  isConfigured: boolean
}

/** VueFlow node type with workflow data */
export type WorkflowNode = Node<WorkflowNodeData>

/** VueFlow edge type with optional label */
export type WorkflowEdge = Edge<{ label?: string }>

// ============================================================================
// WORKFLOW STATE
// ============================================================================

/** Complete workflow state for persistence */
export interface WorkflowState {
  /** Unique workflow identifier */
  id: string
  /** Workflow name */
  name: string
  /** Array of workflow nodes */
  nodes: WorkflowNode[]
  /** Array of connections between nodes */
  edges: WorkflowEdge[]
  /** Canvas viewport state (pan & zoom) */
  viewport: { x: number; y: number; zoom: number }
  /** ISO timestamp of creation */
  createdAt: string
  /** ISO timestamp of last update */
  updatedAt: string
}

// ============================================================================
// EXECUTION STATE
// ============================================================================

/** Overall execution status */
export type ExecutionStatus = 'idle' | 'running' | 'paused' | 'completed' | 'error'

/** Individual node execution status */
export type NodeExecutionStatus = 'pending' | 'running' | 'success' | 'error' | 'skipped'

/** Log entry for execution history */
export interface ExecutionLog {
  /** ID of the node that generated this log */
  nodeId: string
  /** ISO timestamp */
  timestamp: string
  /** Log message */
  message: string
  /** Log severity level */
  type: 'info' | 'success' | 'error' | 'warning'
  /** Optional additional data */
  data?: unknown
}

/** Execution state for a single node */
export interface NodeExecutionState {
  status: NodeExecutionStatus
  /** Output data from node execution */
  output?: unknown
  /** Error message if status is 'error' */
  error?: string
}

/** Complete execution state */
export interface ExecutionState {
  status: ExecutionStatus
  /** ID of currently executing node */
  currentNodeId: string | null
  /** Execution state for each node */
  nodeStates: Record<string, NodeExecutionState>
  /** Execution log history */
  logs: ExecutionLog[]
  /** ISO timestamp when execution started */
  startedAt: string | null
  /** ISO timestamp when execution completed */
  completedAt: string | null
}

// ============================================================================
// HISTORY STATE (Patch-based Undo/Redo)
// ============================================================================

/** 
 * History entry using Immer patches for memory efficiency.
 * Instead of storing full state snapshots, we store only the changes (patches).
 */
export interface HistoryPatchEntry {
  /** Patches to apply for redo (forward) */
  patches: Patch[]
  /** Patches to apply for undo (backward) */
  inversePatches: Patch[]
  /** Timestamp when the action occurred */
  timestamp: number
  /** Human-readable description of the action */
  description?: string
}

/** Base state snapshot (stored once at initialization) */
export interface HistoryBaseState {
  nodes: WorkflowNode[]
  edges: WorkflowEdge[]
}

// ============================================================================
// UI TYPES
// ============================================================================

/** Template for draggable nodes in the palette */
export interface NodeTemplate {
  /** Node type identifier */
  type: NodeType
  /** Display label */
  label: string
  /** Icon identifier or SVG */
  icon: string
  /** Brief description */
  description: string
  /** Theme color (hex or Tailwind class) */
  color: string
  /** Default configuration for new nodes */
  defaultConfig: WorkflowNodeData['config']
}
