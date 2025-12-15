/**
 * History Store (Patch-based Undo/Redo)
 * 
 * Manages undo/redo functionality using Immer patches for memory efficiency.
 * Instead of storing full state snapshots (~50KB each), we store only the
 * changes (patches) which are typically ~100 bytes each.
 * 
 * Memory comparison:
 * - Full snapshots: 100 nodes × 50 actions = ~2.5MB
 * - Patches: 100 nodes × 50 actions = ~50KB (95% reduction)
 */

import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { enablePatches, applyPatches, type Patch } from 'immer'
import type { WorkflowNode, WorkflowEdge, HistoryPatchEntry, HistoryBaseState } from '@/types'
import { MAX_HISTORY_SIZE, deepClone } from '@/utils/constants'

// Enable Immer's patch functionality
enablePatches()

export const useHistoryStore = defineStore('history', () => {
  // ============================================================================
  // STATE
  // ============================================================================
  
  /** Initial state snapshot (stored once) */
  const baseState = ref<HistoryBaseState>({ nodes: [], edges: [] })
  
  /** Stack of patches for undo operations */
  const undoStack = ref<HistoryPatchEntry[]>([])
  
  /** Stack of patches for redo operations */
  const redoStack = ref<HistoryPatchEntry[]>([])
  
  /** Flag to prevent recording changes during undo/redo */
  const isApplyingPatches = ref(false)

  // ============================================================================
  // COMPUTED
  // ============================================================================
  
  /** Whether undo is available */
  const canUndo = computed(() => undoStack.value.length > 0)
  
  /** Whether redo is available */
  const canRedo = computed(() => redoStack.value.length > 0)
  
  /** Number of actions in undo history */
  const historyLength = computed(() => undoStack.value.length)

  // ============================================================================
  // ACTIONS
  // ============================================================================

  /**
   * Initialize the base state for history tracking.
   * Should be called when loading a workflow or starting fresh.
   */
  function initBaseState(nodes: WorkflowNode[], edges: WorkflowEdge[]) {
    baseState.value = {
      nodes: deepClone(nodes),
      edges: deepClone(edges)
    }
    undoStack.value = []
    redoStack.value = []
  }

  /**
   * Record a state change using pre-computed patches from Immer.
   * This is the optimized method - patches are generated ONCE in workflow store
   * and passed directly here, avoiding double computation.
   * 
   * @param patches - Patches to redo this action (from produceWithPatches)
   * @param inversePatches - Patches to undo this action (from produceWithPatches)
   * @param description - Human-readable description of the action
   */
  function recordPatches(
    patches: Patch[],
    inversePatches: Patch[],
    description?: string
  ) {
    // Don't record changes during undo/redo
    if (isApplyingPatches.value) return

    // Only record if there are actual changes
    if (patches.length === 0) return

    const entry: HistoryPatchEntry = {
      patches,
      inversePatches,
      timestamp: Date.now(),
      description
    }

    // Add to undo stack (limit size)
    undoStack.value = [...undoStack.value, entry].slice(-MAX_HISTORY_SIZE)
    
    // Clear redo stack on new action
    redoStack.value = []
  }

  /**
   * Undo the last action.
   * @returns The previous state to restore, or null if nothing to undo
   */
  function undo(): { nodes: WorkflowNode[], edges: WorkflowEdge[] } | null {
    if (!canUndo.value) return null

    isApplyingPatches.value = true

    // Pop from undo stack
    const entry = undoStack.value[undoStack.value.length - 1]
    undoStack.value = undoStack.value.slice(0, -1)
    
    // Push to redo stack
    redoStack.value = [entry, ...redoStack.value]

    // Reconstruct current state and apply inverse patches
    const currentState = reconstructState()
    const previousState = applyPatches(currentState, entry.inversePatches)

    isApplyingPatches.value = false
    return previousState as { nodes: WorkflowNode[], edges: WorkflowEdge[] }
  }

  /**
   * Redo the last undone action.
   * @returns The next state to restore, or null if nothing to redo
   */
  function redo(): { nodes: WorkflowNode[], edges: WorkflowEdge[] } | null {
    if (!canRedo.value) return null

    isApplyingPatches.value = true

    // Pop from redo stack
    const entry = redoStack.value[0]
    redoStack.value = redoStack.value.slice(1)
    
    // Push to undo stack
    undoStack.value = [...undoStack.value, entry]

    // Reconstruct state (patches already applied via undo stack)
    const currentState = reconstructState()

    isApplyingPatches.value = false
    return currentState as { nodes: WorkflowNode[], edges: WorkflowEdge[] }
  }

  /**
   * Reconstruct the current state by applying all patches to the base state.
   * This is used internally for undo/redo operations.
   */
  function reconstructState(): HistoryBaseState {
    let state = deepClone(baseState.value)
    
    for (const entry of undoStack.value) {
      state = applyPatches(state, entry.patches)
    }
    
    return state
  }

  /**
   * Clear all history (undo and redo stacks).
   */
  function clear() {
    undoStack.value = []
    redoStack.value = []
  }

  // ============================================================================
  // EXPORTS
  // ============================================================================

  return {
    // State
    baseState,
    undoStack,
    redoStack,
    isApplyingPatches,

    // Computed
    canUndo,
    canRedo,
    historyLength,

    // Actions
    initBaseState,
    recordPatches,
    undo,
    redo,
    clear,
    reconstructState
  }
})
