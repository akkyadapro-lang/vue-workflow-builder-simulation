/**
 * Application Constants
 * 
 * Centralized configuration values to avoid magic numbers and strings.
 * Makes the codebase more maintainable and easier to configure.
 */

import { toRaw, isRef, isReactive, isProxy } from 'vue'

// ============================================================================
// DEEP CLONE UTILITY
// ============================================================================

/**
 * Deep clone an object, properly handling Vue reactivity.
 * Uses structuredClone for performance when possible,
 * falls back to JSON for reactive objects.
 * 
 * @param obj - The object to clone
 * @returns A deep clone of the object
 */
export function deepClone<T>(obj: T): T {
  if (obj === null || obj === undefined) return obj
  
  // Unwrap Vue reactivity first
  const rawObj = isRef(obj) || isReactive(obj) || isProxy(obj) 
    ? toRaw(obj) 
    : obj
  
  // For primitive types, return as-is
  if (typeof rawObj !== 'object') return rawObj
  
  // Try structuredClone first (faster for large objects)
  try {
    return structuredClone(rawObj)
  } catch {
    // Fallback to JSON for objects that can't be cloned
    // (e.g., objects with circular refs or special types)
    return JSON.parse(JSON.stringify(rawObj))
  }
}

// ============================================================================
// STORAGE
// ============================================================================

/** LocalStorage key for persisting workflow state */
export const STORAGE_KEY = 'workflow-builder-state'

/** Debounce delay for auto-save (milliseconds) */
export const AUTO_SAVE_DELAY = 1000

// ============================================================================
// HISTORY (Undo/Redo)
// ============================================================================

/** Maximum number of history entries to keep */
export const MAX_HISTORY_SIZE = 100

// ============================================================================
// EXECUTION SIMULATION
// ============================================================================

/** Simulation speed multiplier (1000 = 1 real second = 1ms simulated) */
export const SIMULATION_SPEED = 1000

/** Duration to show a node in "running" state (milliseconds) */
export const NODE_EXECUTION_TIME = 1500

/** Delay between node executions (milliseconds) */
export const STEP_TRANSITION_TIME = 800

/** Maximum simulated delay time for UX (milliseconds) */
export const MAX_SIMULATED_DELAY = 10000

/** Quick transition time for skipped nodes (milliseconds) */
export const SKIPPED_NODE_TRANSITION = 200

// ============================================================================
// CANVAS & UI
// ============================================================================

/** Default viewport settings */
export const DEFAULT_VIEWPORT = { x: 0, y: 0, zoom: 1 }

/** Default workflow name */
export const DEFAULT_WORKFLOW_NAME = 'Untitled Workflow'

// ============================================================================
// VALIDATION
// ============================================================================

/** Regex patterns for validation */
export const VALIDATION_PATTERNS = {
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  url: /^(https?:\/\/|\/|{{)/,
  phone: /^\+?[\d\s-()]+$/,
} as const

/** Minimum/maximum values for inputs */
export const VALIDATION_LIMITS = {
  labelMinLength: 1,
  labelMaxLength: 100,
  descriptionMaxLength: 500,
  delayMinDuration: 1,
  delayMaxDuration: 365 * 24, // Max 1 year in hours
} as const

// ============================================================================
// ERROR MESSAGES
// ============================================================================

export const ERROR_MESSAGES = {
  // Validation errors
  REQUIRED_FIELD: 'This field is required',
  INVALID_EMAIL: 'Please enter a valid email address',
  INVALID_URL: 'Please enter a valid URL',
  INVALID_PHONE: 'Please enter a valid phone number',
  
  // Workflow errors
  CYCLE_DETECTED: 'Cannot create connection: would create a cycle',
  NODE_NOT_FOUND: 'Node not found',
  IMPORT_FAILED: 'Failed to import workflow: Invalid JSON format',
  EXPORT_FAILED: 'Failed to export workflow',
  
  // Execution errors
  NO_NODES: 'No nodes to execute',
  EXECUTION_FAILED: 'Workflow execution failed',
} as const

