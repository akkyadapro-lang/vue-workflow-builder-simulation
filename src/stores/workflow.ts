/**
 * Workflow Store
 * 
 * Central state management for the workflow builder. Handles:
 * - Node and edge CRUD operations
 * - DAG validation (cycle detection)
 * - Topological sorting for execution order
 * - Persistence (localStorage auto-save, import/export)
 * - Integration with history store for undo/redo
 */

import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'
import { v4 as uuidv4 } from 'uuid'
import { produceWithPatches, enablePatches, type Patch } from 'immer'
import type { 
  WorkflowNode, 
  WorkflowEdge, 
  WorkflowState, 
  WorkflowNodeData,
  NodeType 
} from '@/types'
import { useHistoryStore } from './history'
import { STORAGE_KEY, AUTO_SAVE_DELAY, DEFAULT_WORKFLOW_NAME, DEFAULT_VIEWPORT } from '@/utils/constants'

// Enable Immer's patch functionality for efficient state updates
enablePatches()

export const useWorkflowStore = defineStore('workflow', () => {
  // ============================================================================
  // STATE
  // ============================================================================
  
  /** Unique workflow identifier */
  const id = ref(uuidv4())
  
  /** Workflow display name */
  const name = ref(DEFAULT_WORKFLOW_NAME)
  
  /** Array of workflow nodes */
  const nodes = ref<WorkflowNode[]>([])
  
  /** Array of connections between nodes */
  const edges = ref<WorkflowEdge[]>([])
  
  /** Canvas viewport state (pan position and zoom level) */
  const viewport = ref({ ...DEFAULT_VIEWPORT })
  
  /** Currently selected node ID (null if none selected) */
  const selectedNodeId = ref<string | null>(null)
  
  /** Whether there are unsaved changes */
  const isDirty = ref(false)

  // ============================================================================
  // COMPUTED
  // ============================================================================
  
  /** Currently selected node object */
  const selectedNode = computed(() => 
    nodes.value.find(n => n.id === selectedNodeId.value) || null
  )

  /** Total number of nodes */
  const nodeCount = computed(() => nodes.value.length)
  
  /** Total number of edges */
  const edgeCount = computed(() => edges.value.length)

  // ============================================================================
  // HELPER FUNCTIONS
  // ============================================================================

  /**
   * Record patches for undo/redo functionality.
   * Patches are passed directly - NO double computation!
   */
  function recordPatches(patches: Patch[], inversePatches: Patch[], description?: string) {
    const historyStore = useHistoryStore()
    historyStore.recordPatches(patches, inversePatches, description)
  }

  /**
   * Find a node by its ID.
   */
  function getNodeById(nodeId: string): WorkflowNode | undefined {
    return nodes.value.find(n => n.id === nodeId)
  }

  // ============================================================================
  // NODE OPERATIONS
  // ============================================================================

  /**
   * Add a new node to the workflow.
   * 
   * @param nodeType - Type of node (trigger, action, logic, delay)
   * @param position - Canvas position { x, y }
   * @param data - Optional partial node data to override defaults
   * @returns The created node
   */
  function addNode(
    nodeType: NodeType, 
    position: { x: number; y: number },
    data: Partial<WorkflowNodeData> = {}
  ): WorkflowNode {
    // Default configurations for each node type
    const nodeDefaults: Record<NodeType, Partial<WorkflowNodeData>> = {
      trigger: { label: 'Trigger', config: { triggerType: 'manual' } },
      action: { label: 'Action', config: null },
      logic: { label: 'Condition', config: null },
      delay: { label: 'Delay', config: { duration: 1, unit: 'hours' } }
    }

    const newNode: WorkflowNode = {
      id: uuidv4(),
      type: nodeType,
      position,
      data: {
        label: data.label || nodeDefaults[nodeType].label || 'Node',
        nodeType,
        config: data.config ?? nodeDefaults[nodeType].config ?? null,
        description: data.description || '',
        isConfigured: false,
        ...data
      }
    }

    // Combined state for history (nodes + edges)
    const prevState = { nodes: nodes.value, edges: edges.value }

    // Apply change using Immer and capture patches in ONE operation
    const [nextState, patches, inversePatches] = produceWithPatches(prevState, draft => {
      draft.nodes.push(newNode as WorkflowNode)
    })
    
    nodes.value = nextState.nodes
    isDirty.value = true
    
    // Pass patches directly - no recalculation!
    recordPatches(patches, inversePatches, `Add ${nodeType} node`)

    return newNode
  }

  /**
   * Update a node's properties.
   */
  function updateNode(nodeId: string, updates: Partial<WorkflowNode>) {
    const prevState = { nodes: nodes.value, edges: edges.value }

    const [nextState, patches, inversePatches] = produceWithPatches(prevState, draft => {
      const index = draft.nodes.findIndex(n => n.id === nodeId)
      if (index !== -1) {
        Object.assign(draft.nodes[index], updates)
      }
    })

    nodes.value = nextState.nodes
    isDirty.value = true
    recordPatches(patches, inversePatches, 'Update node')
  }

  /**
   * Update a node's data (label, config, etc.).
   */
  function updateNodeData(nodeId: string, dataUpdates: Partial<WorkflowNodeData>) {
    const prevState = { nodes: nodes.value, edges: edges.value }

    const [nextState, patches, inversePatches] = produceWithPatches(prevState, draft => {
      const node = draft.nodes.find(n => n.id === nodeId)
      if (node && node.data) {
        node.data = { ...node.data, ...dataUpdates } as typeof node.data
      }
    })

    nodes.value = nextState.nodes
    isDirty.value = true
    recordPatches(patches, inversePatches, 'Update node config')
  }

  /**
   * Remove a node and all its connected edges.
   */
  function removeNode(nodeId: string) {
    const prevState = { nodes: nodes.value, edges: edges.value }

    const [nextState, patches, inversePatches] = produceWithPatches(prevState, draft => {
      // Remove node
      const index = draft.nodes.findIndex(n => n.id === nodeId)
      if (index !== -1) {
        draft.nodes.splice(index, 1)
      }
      // Remove connected edges
      draft.edges = draft.edges.filter(e => e.source !== nodeId && e.target !== nodeId)
    })

    nodes.value = nextState.nodes
    edges.value = nextState.edges

    // Deselect if this node was selected
    if (selectedNodeId.value === nodeId) {
      selectedNodeId.value = null
    }

    isDirty.value = true
    recordPatches(patches, inversePatches, 'Remove node')
  }

  /**
   * Remove multiple nodes at once.
   */
  function removeNodes(nodeIds: string[]) {
    const prevState = { nodes: nodes.value, edges: edges.value }

    const [nextState, patches, inversePatches] = produceWithPatches(prevState, draft => {
      draft.nodes = draft.nodes.filter(n => !nodeIds.includes(n.id))
      draft.edges = draft.edges.filter(e => !nodeIds.includes(e.source) && !nodeIds.includes(e.target))
    })

    nodes.value = nextState.nodes
    edges.value = nextState.edges

    if (selectedNodeId.value && nodeIds.includes(selectedNodeId.value)) {
      selectedNodeId.value = null
    }

    isDirty.value = true
    recordPatches(patches, inversePatches, `Remove ${nodeIds.length} nodes`)
  }

  /**
   * Duplicate a node with offset position.
   */
  function duplicateNode(nodeId: string): WorkflowNode | null {
    const node = getNodeById(nodeId)
    if (!node) return null

    return addNode(
      node.data!.nodeType,
      { x: node.position.x + 50, y: node.position.y + 50 },
      { ...node.data! }
    )
  }

  // ============================================================================
  // EDGE OPERATIONS
  // ============================================================================

  /**
   * Add a new edge (connection) between nodes.
   * Validates that the connection won't create a cycle (DAG enforcement).
   * 
   * @throws Error if connection would create a cycle
   */
  function addEdge(edge: Omit<WorkflowEdge, 'id'>): WorkflowEdge {
    // DAG enforcement - prevent cycles
    if (wouldCreateCycle(edge.source, edge.target)) {
      console.warn('Connection would create a cycle, rejecting')
      throw new Error('Cannot create connection: would create a cycle')
    }

    const newEdge: WorkflowEdge = {
      id: `e-${edge.source}-${edge.target}-${uuidv4().slice(0, 8)}`,
      ...edge
    }

    const prevState = { nodes: nodes.value, edges: edges.value }

    const [nextState, patches, inversePatches] = produceWithPatches(prevState, draft => {
      draft.edges.push(newEdge)
    })

    edges.value = nextState.edges
    isDirty.value = true
    recordPatches(patches, inversePatches, 'Add connection')

    return newEdge
  }

  /**
   * Update an edge's properties.
   */
  function updateEdge(edgeId: string, updates: Partial<WorkflowEdge>) {
    const prevState = { nodes: nodes.value, edges: edges.value }

    const [nextState, patches, inversePatches] = produceWithPatches(prevState, draft => {
      const index = draft.edges.findIndex(e => e.id === edgeId)
      if (index !== -1) {
        Object.assign(draft.edges[index], updates)
      }
    })

    edges.value = nextState.edges
    isDirty.value = true
    recordPatches(patches, inversePatches, 'Update connection')
  }

  /**
   * Remove an edge.
   */
  function removeEdge(edgeId: string) {
    const prevState = { nodes: nodes.value, edges: edges.value }

    const [nextState, patches, inversePatches] = produceWithPatches(prevState, draft => {
      const index = draft.edges.findIndex(e => e.id === edgeId)
      if (index !== -1) {
        draft.edges.splice(index, 1)
      }
    })

    edges.value = nextState.edges
    isDirty.value = true
    recordPatches(patches, inversePatches, 'Remove connection')
  }

  // ============================================================================
  // GRAPH ALGORITHMS
  // ============================================================================

  /**
   * Check if adding an edge would create a cycle using DFS.
   * Workflows must be DAGs (Directed Acyclic Graphs).
   */
  function wouldCreateCycle(source: string, target: string): boolean {
    const adjacency: Record<string, string[]> = {}
    
    // Build adjacency list from existing edges
    for (const edge of edges.value) {
      if (!adjacency[edge.source]) {
        adjacency[edge.source] = []
      }
      adjacency[edge.source].push(edge.target)
    }

    // Add the proposed edge temporarily
    if (!adjacency[source]) {
      adjacency[source] = []
    }
    adjacency[source].push(target)

    // DFS to detect cycle
    const visited = new Set<string>()
    const recursionStack = new Set<string>()

    function dfs(node: string): boolean {
      visited.add(node)
      recursionStack.add(node)

      const neighbors = adjacency[node] || []
      for (const neighbor of neighbors) {
        if (!visited.has(neighbor)) {
          if (dfs(neighbor)) return true
        } else if (recursionStack.has(neighbor)) {
          return true // Cycle detected!
        }
      }

      recursionStack.delete(node)
      return false
    }

    // Check from all nodes
    for (const node of nodes.value) {
      if (!visited.has(node.id)) {
        if (dfs(node.id)) return true
      }
    }

    return false
  }

  /**
   * Get nodes in topological order for execution.
   * Uses Kahn's algorithm for topological sorting.
   * 
   * @returns Array of node IDs in execution order
   */
  function getTopologicalOrder(): string[] {
    const inDegree: Record<string, number> = {}
    const adjacency: Record<string, string[]> = {}

    // Initialize in-degree and adjacency list
    for (const node of nodes.value) {
      inDegree[node.id] = 0
      adjacency[node.id] = []
    }

    // Build graph
    for (const edge of edges.value) {
      adjacency[edge.source].push(edge.target)
      inDegree[edge.target]++
    }

    // Kahn's algorithm - start with nodes that have no incoming edges
    const queue: string[] = []
    for (const nodeId in inDegree) {
      if (inDegree[nodeId] === 0) {
        queue.push(nodeId)
      }
    }

    const order: string[] = []
    while (queue.length > 0) {
      const current = queue.shift()!
      order.push(current)

      for (const neighbor of adjacency[current]) {
        inDegree[neighbor]--
        if (inDegree[neighbor] === 0) {
          queue.push(neighbor)
        }
      }
    }

    return order
  }

  // ============================================================================
  // SELECTION & VIEWPORT
  // ============================================================================

  /**
   * Select a node (or deselect by passing null).
   */
  function selectNode(nodeId: string | null) {
    selectedNodeId.value = nodeId
  }

  /**
   * Update the canvas viewport (pan and zoom state).
   */
  function setViewport(newViewport: { x: number; y: number; zoom: number }) {
    viewport.value = newViewport
  }

  /**
   * Batch update multiple node positions (for drag multi-select).
   */
  function batchUpdateNodes(updates: Array<{ id: string; position: { x: number; y: number } }>) {
    const prevState = { nodes: nodes.value, edges: edges.value }

    const [nextState, patches, inversePatches] = produceWithPatches(prevState, draft => {
      for (const update of updates) {
        const node = draft.nodes.find(n => n.id === update.id)
        if (node) {
          node.position = update.position
        }
      }
    })

    nodes.value = nextState.nodes
    isDirty.value = true
    recordPatches(patches, inversePatches, 'Move nodes')
  }

  // ============================================================================
  // DIRECT STATE SETTERS (for undo/redo)
  // ============================================================================

  /**
   * Set nodes directly without recording history.
   * Used by undo/redo to restore state.
   */
  function setNodes(newNodes: WorkflowNode[]) {
    nodes.value = newNodes
    isDirty.value = true
  }

  /**
   * Set edges directly without recording history.
   * Used by undo/redo to restore state.
   */
  function setEdges(newEdges: WorkflowEdge[]) {
    edges.value = newEdges
    isDirty.value = true
  }

  // ============================================================================
  // PERSISTENCE
  // ============================================================================

  /**
   * Save workflow state to localStorage.
   */
  function saveToStorage() {
    const state: WorkflowState = {
      id: id.value,
      name: name.value,
      nodes: nodes.value,
      edges: edges.value,
      viewport: viewport.value,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    isDirty.value = false
  }

  /**
   * Load workflow state from localStorage.
   * @returns true if successfully loaded, false otherwise
   */
  function loadFromStorage(): boolean {
    const data = localStorage.getItem(STORAGE_KEY)
    if (!data) return false

    try {
      const state: WorkflowState = JSON.parse(data)
      id.value = state.id
      name.value = state.name
      nodes.value = state.nodes
      edges.value = state.edges
      viewport.value = state.viewport
      isDirty.value = false

      // Initialize history with loaded state as base
      const historyStore = useHistoryStore()
      historyStore.clear()
      historyStore.initBaseState(nodes.value, edges.value)

      return true
    } catch (error) {
      console.error('Failed to load workflow from storage:', error)
      return false
    }
  }

  /**
   * Export workflow as formatted JSON string.
   */
  function exportWorkflow(): string {
    const state: WorkflowState = {
      id: id.value,
      name: name.value,
      nodes: nodes.value,
      edges: edges.value,
      viewport: viewport.value,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }

    return JSON.stringify(state, null, 2)
  }

  /**
   * Import workflow from JSON string.
   * @returns true if successfully imported, false otherwise
   */
  function importWorkflow(json: string): boolean {
    try {
      const state: WorkflowState = JSON.parse(json)
      id.value = state.id || uuidv4()
      name.value = state.name
      nodes.value = state.nodes
      edges.value = state.edges
      viewport.value = state.viewport || { ...DEFAULT_VIEWPORT }
      isDirty.value = true

      // Initialize history with imported state as base
      const historyStore = useHistoryStore()
      historyStore.clear()
      historyStore.initBaseState(nodes.value, edges.value)

      return true
    } catch (error) {
      console.error('Failed to import workflow:', error)
      return false
    }
  }

  /**
   * Clear the workflow and reset to empty state.
   */
  function clearWorkflow() {
    const historyStore = useHistoryStore()
    
    id.value = uuidv4()
    name.value = DEFAULT_WORKFLOW_NAME
    nodes.value = []
    edges.value = []
    viewport.value = { ...DEFAULT_VIEWPORT }
    selectedNodeId.value = null
    isDirty.value = false

    historyStore.clear()
    historyStore.initBaseState([], [])
  }

  // ============================================================================
  // AUTO-SAVE
  // ============================================================================

  /** Debounce timer for auto-save */
  let saveTimeout: ReturnType<typeof setTimeout> | null = null
  
  // Watch for changes and auto-save after debounce delay
  watch(
    [nodes, edges],
    () => {
      if (saveTimeout) {
        clearTimeout(saveTimeout)
      }
      saveTimeout = setTimeout(() => {
        saveToStorage()
      }, AUTO_SAVE_DELAY)
    },
    { deep: true }
  )

  // ============================================================================
  // EXPORTS
  // ============================================================================

  return {
    // State
    id,
    name,
    nodes,
    edges,
    viewport,
    selectedNodeId,
    isDirty,

    // Computed
    selectedNode,
    nodeCount,
    edgeCount,

    // Node operations
    getNodeById,
    addNode,
    updateNode,
    updateNodeData,
    removeNode,
    removeNodes,
    duplicateNode,

    // Edge operations
    addEdge,
    updateEdge,
    removeEdge,

    // Selection & viewport
    selectNode,
    setViewport,
    batchUpdateNodes,

    // Direct setters (for undo/redo)
    setNodes,
    setEdges,

    // Graph algorithms
    getTopologicalOrder,

    // Persistence
    saveToStorage,
    loadFromStorage,
    exportWorkflow,
    importWorkflow,
    clearWorkflow
  }
})
