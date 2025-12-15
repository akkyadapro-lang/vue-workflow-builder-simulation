/**
 * Workflow Store Tests
 * 
 * Comprehensive test suite covering:
 * - Node CRUD operations
 * - Edge operations and DAG validation
 * - Topological sorting
 * - Persistence (import/export)
 * - Undo/Redo functionality
 * - Input validation
 */

import { describe, it, expect, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useWorkflowStore } from '@/stores/workflow'
import { useHistoryStore } from '@/stores/history'
import { 
  validateLabel, 
  validateActionConfig, 
  validateTriggerConfig,
  validateDelayConfig,
  isValidEmail,
  isValidUrl,
  isValidJson 
} from '@/utils/validation'

// ============================================================================
// TEST SETUP
// ============================================================================

describe('Workflow Store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    // Initialize history for each test
    const historyStore = useHistoryStore()
    historyStore.initBaseState([], [])
  })

  // ==========================================================================
  // NODE OPERATIONS
  // ==========================================================================

  describe('Node Operations', () => {
    it('should add a node with correct defaults', () => {
      const store = useWorkflowStore()
      
      const node = store.addNode('trigger', { x: 100, y: 100 })
      
      expect(store.nodes).toHaveLength(1)
      expect(node.type).toBe('trigger')
      expect(node.position).toEqual({ x: 100, y: 100 })
      expect(node.data!.nodeType).toBe('trigger')
      expect(node.data!.label).toBe('Trigger')
      expect(node.data!.isConfigured).toBe(false)
    })

    it('should add node with custom data', () => {
      const store = useWorkflowStore()
      
      const node = store.addNode('action', { x: 200, y: 200 }, {
        label: 'Custom Action',
        description: 'My custom action'
      })
      
      expect(node.data!.label).toBe('Custom Action')
      expect(node.data!.description).toBe('My custom action')
    })

    it('should update node data correctly', () => {
      const store = useWorkflowStore()
      const node = store.addNode('action', { x: 100, y: 100 })
      
      store.updateNodeData(node.id, { 
        label: 'Updated Label', 
        isConfigured: true,
        config: { actionType: 'http', method: 'GET', url: 'https://api.test.com' }
      })
      
      const updated = store.getNodeById(node.id)
      expect(updated?.data?.label).toBe('Updated Label')
      expect(updated?.data?.isConfigured).toBe(true)
      expect(updated?.data?.config).toHaveProperty('actionType', 'http')
    })

    it('should remove a node and clear selection', () => {
      const store = useWorkflowStore()
      const node = store.addNode('trigger', { x: 100, y: 100 })
      store.selectNode(node.id)
      
      expect(store.selectedNodeId).toBe(node.id)
      
      store.removeNode(node.id)
      
      expect(store.nodes).toHaveLength(0)
      expect(store.selectedNodeId).toBeNull()
    })

    it('should remove multiple nodes at once', () => {
      const store = useWorkflowStore()
      const node1 = store.addNode('trigger', { x: 100, y: 100 })
      const node2 = store.addNode('action', { x: 200, y: 100 })
      const node3 = store.addNode('action', { x: 300, y: 100 })
      
      store.removeNodes([node1.id, node2.id])
      
      expect(store.nodes).toHaveLength(1)
      expect(store.nodes[0].id).toBe(node3.id)
    })

    it('should duplicate a node with offset position', () => {
      const store = useWorkflowStore()
      const original = store.addNode('action', { x: 100, y: 100 }, { 
        label: 'Original',
        config: { actionType: 'email', recipient: 'test@test.com', subject: 'Test', body: 'Body' }
      })
      
      const duplicate = store.duplicateNode(original.id)
      
      expect(store.nodes).toHaveLength(2)
      expect(duplicate?.data?.label).toBe('Original')
      expect(duplicate?.position.x).toBe(150) // offset by 50
      expect(duplicate?.position.y).toBe(150)
    })

    it('should return undefined for non-existent node', () => {
      const store = useWorkflowStore()
      
      const node = store.getNodeById('non-existent-id')
      
      expect(node).toBeUndefined()
    })
  })

  // ==========================================================================
  // EDGE OPERATIONS
  // ==========================================================================

  describe('Edge Operations', () => {
    it('should add an edge between nodes', () => {
      const store = useWorkflowStore()
      const node1 = store.addNode('trigger', { x: 100, y: 100 })
      const node2 = store.addNode('action', { x: 100, y: 200 })
      
      const edge = store.addEdge({ source: node1.id, target: node2.id })
      
      expect(store.edges).toHaveLength(1)
      expect(edge.source).toBe(node1.id)
      expect(edge.target).toBe(node2.id)
      expect(edge.id).toContain('e-')
    })

    it('should remove connected edges when node is removed', () => {
      const store = useWorkflowStore()
      const node1 = store.addNode('trigger', { x: 100, y: 100 })
      const node2 = store.addNode('action', { x: 100, y: 200 })
      const node3 = store.addNode('action', { x: 100, y: 300 })
      
      store.addEdge({ source: node1.id, target: node2.id })
      store.addEdge({ source: node2.id, target: node3.id })
      
      expect(store.edges).toHaveLength(2)
      
      store.removeNode(node2.id)
      
      expect(store.edges).toHaveLength(0)
    })

    it('should prevent cycles (DAG enforcement)', () => {
      const store = useWorkflowStore()
      const node1 = store.addNode('trigger', { x: 100, y: 100 })
      const node2 = store.addNode('action', { x: 100, y: 200 })
      const node3 = store.addNode('action', { x: 100, y: 300 })
      
      store.addEdge({ source: node1.id, target: node2.id })
      store.addEdge({ source: node2.id, target: node3.id })
      
      // This should throw because it creates a cycle
      expect(() => {
        store.addEdge({ source: node3.id, target: node1.id })
      }).toThrow('Cannot create connection: would create a cycle')
    })

    it('should prevent self-loops', () => {
      const store = useWorkflowStore()
      const node = store.addNode('trigger', { x: 100, y: 100 })
      
      expect(() => {
        store.addEdge({ source: node.id, target: node.id })
      }).toThrow()
    })

    it('should update edge properties', () => {
      const store = useWorkflowStore()
      const node1 = store.addNode('trigger', { x: 100, y: 100 })
      const node2 = store.addNode('action', { x: 100, y: 200 })
      const edge = store.addEdge({ source: node1.id, target: node2.id })
      
      store.updateEdge(edge.id, { label: 'Connection Label' } as any)
      
      const updated = store.edges.find(e => e.id === edge.id)
      expect(updated?.label).toBe('Connection Label')
    })
  })

  // ==========================================================================
  // TOPOLOGICAL SORT
  // ==========================================================================

  describe('Topological Order', () => {
    it('should return nodes in correct topological order', () => {
      const store = useWorkflowStore()
      const trigger = store.addNode('trigger', { x: 100, y: 100 })
      const action1 = store.addNode('action', { x: 100, y: 200 })
      const action2 = store.addNode('action', { x: 100, y: 300 })
      
      store.addEdge({ source: trigger.id, target: action1.id })
      store.addEdge({ source: action1.id, target: action2.id })
      
      const order = store.getTopologicalOrder()
      
      expect(order.indexOf(trigger.id)).toBeLessThan(order.indexOf(action1.id))
      expect(order.indexOf(action1.id)).toBeLessThan(order.indexOf(action2.id))
    })

    it('should handle diamond dependencies', () => {
      const store = useWorkflowStore()
      const trigger = store.addNode('trigger', { x: 200, y: 100 })
      const left = store.addNode('action', { x: 100, y: 200 })
      const right = store.addNode('action', { x: 300, y: 200 })
      const merge = store.addNode('action', { x: 200, y: 300 })
      
      store.addEdge({ source: trigger.id, target: left.id })
      store.addEdge({ source: trigger.id, target: right.id })
      store.addEdge({ source: left.id, target: merge.id })
      store.addEdge({ source: right.id, target: merge.id })
      
      const order = store.getTopologicalOrder()
      
      // Trigger should come first
      expect(order[0]).toBe(trigger.id)
      // Merge should come last
      expect(order[order.length - 1]).toBe(merge.id)
    })

    it('should return empty array for empty workflow', () => {
      const store = useWorkflowStore()
      
      const order = store.getTopologicalOrder()
      
      expect(order).toEqual([])
    })
  })

  // ==========================================================================
  // PERSISTENCE
  // ==========================================================================

  describe('Persistence', () => {
    it('should export workflow as valid JSON', () => {
      const store = useWorkflowStore()
      store.name = 'Test Workflow'
      store.addNode('trigger', { x: 100, y: 100 })
      store.addNode('action', { x: 100, y: 200 })
      
      const json = store.exportWorkflow()
      const parsed = JSON.parse(json)
      
      expect(parsed.name).toBe('Test Workflow')
      expect(parsed.nodes).toHaveLength(2)
      expect(parsed).toHaveProperty('id')
      expect(parsed).toHaveProperty('viewport')
      expect(parsed).toHaveProperty('createdAt')
    })

    it('should import workflow from valid JSON', () => {
      const store = useWorkflowStore()
      const json = JSON.stringify({
        id: 'test-id',
        name: 'Imported Workflow',
        nodes: [
          {
            id: 'node-1',
            type: 'trigger',
            position: { x: 100, y: 100 },
            data: {
              label: 'Test Trigger',
              nodeType: 'trigger',
              config: { triggerType: 'manual' },
              isConfigured: true
            }
          }
        ],
        edges: [],
        viewport: { x: 50, y: 50, zoom: 1.5 }
      })
      
      const success = store.importWorkflow(json)
      
      expect(success).toBe(true)
      expect(store.name).toBe('Imported Workflow')
      expect(store.nodes).toHaveLength(1)
      expect(store.viewport).toEqual({ x: 50, y: 50, zoom: 1.5 })
    })

    it('should handle invalid JSON on import', () => {
      const store = useWorkflowStore()
      
      const success = store.importWorkflow('invalid json {{{')
      
      expect(success).toBe(false)
    })

    it('should clear workflow correctly', () => {
      const store = useWorkflowStore()
      store.name = 'Test'
      store.addNode('trigger', { x: 100, y: 100 })
      store.addNode('action', { x: 200, y: 200 })
      
      store.clearWorkflow()
      
      expect(store.nodes).toHaveLength(0)
      expect(store.edges).toHaveLength(0)
      expect(store.name).toBe('Untitled Workflow')
    })
  })
})

// ============================================================================
// HISTORY STORE TESTS
// ============================================================================

describe('History Store (Patch-based Undo/Redo)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('should initialize with base state', () => {
    const history = useHistoryStore()
    
    history.initBaseState([], [])
    
    expect(history.canUndo).toBe(false)
    expect(history.canRedo).toBe(false)
  })

  it('should track changes and enable undo', () => {
    const history = useHistoryStore()
    const workflow = useWorkflowStore()
    
    history.initBaseState([], [])
    workflow.addNode('trigger', { x: 100, y: 100 })
    
    expect(history.canUndo).toBe(true)
    expect(history.historyLength).toBeGreaterThan(0)
  })

  it('should undo to previous state', () => {
    const history = useHistoryStore()
    const workflow = useWorkflowStore()
    
    history.initBaseState([], [])
    workflow.addNode('trigger', { x: 100, y: 100 })
    
    expect(workflow.nodes).toHaveLength(1)
    
    const previous = history.undo()
    
    expect(previous).not.toBeNull()
    expect(previous?.nodes).toHaveLength(0)
    expect(history.canRedo).toBe(true)
  })

  it('should redo to next state', () => {
    const history = useHistoryStore()
    const workflow = useWorkflowStore()
    
    history.initBaseState([], [])
    workflow.addNode('trigger', { x: 100, y: 100 })
    
    history.undo()
    const next = history.redo()
    
    expect(next).not.toBeNull()
    expect(next?.nodes).toHaveLength(1)
  })

  it('should clear redo stack on new action after undo', () => {
    const history = useHistoryStore()
    const workflow = useWorkflowStore()
    
    history.initBaseState([], [])
    workflow.addNode('trigger', { x: 100, y: 100 })
    workflow.addNode('action', { x: 200, y: 200 })
    
    history.undo()
    expect(history.canRedo).toBe(true)
    
    // New action
    workflow.addNode('delay', { x: 300, y: 300 })
    
    expect(history.canRedo).toBe(false)
  })

  it('should clear history when requested', () => {
    const history = useHistoryStore()
    const workflow = useWorkflowStore()
    
    history.initBaseState([], [])
    workflow.addNode('trigger', { x: 100, y: 100 })
    
    history.clear()
    
    expect(history.canUndo).toBe(false)
    expect(history.canRedo).toBe(false)
  })
})

// ============================================================================
// VALIDATION TESTS
// ============================================================================

describe('Validation Utilities', () => {
  describe('Label Validation', () => {
    it('should reject empty labels', () => {
      expect(validateLabel('')).not.toBeNull()
      expect(validateLabel('   ')).not.toBeNull()
    })

    it('should accept valid labels', () => {
      expect(validateLabel('Valid Label')).toBeNull()
      expect(validateLabel('A')).toBeNull()
    })
  })

  describe('Email Validation', () => {
    it('should validate correct emails', () => {
      expect(isValidEmail('test@example.com')).toBe(true)
      expect(isValidEmail('user.name@domain.co.uk')).toBe(true)
    })

    it('should reject invalid emails', () => {
      expect(isValidEmail('invalid')).toBe(false)
      expect(isValidEmail('no@domain')).toBe(false)
      expect(isValidEmail('')).toBe(false)
    })

    it('should accept template variables', () => {
      expect(isValidEmail('{{user.email}}')).toBe(true)
    })
  })

  describe('URL Validation', () => {
    it('should validate correct URLs', () => {
      expect(isValidUrl('https://api.example.com')).toBe(true)
      expect(isValidUrl('http://localhost:3000')).toBe(true)
      expect(isValidUrl('/api/endpoint')).toBe(true)
    })

    it('should reject invalid URLs', () => {
      expect(isValidUrl('')).toBe(false)
      expect(isValidUrl('not a url')).toBe(false)
    })

    it('should accept template variables', () => {
      expect(isValidUrl('{{env.API_URL}}/users')).toBe(true)
    })
  })

  describe('JSON Validation', () => {
    it('should validate correct JSON', () => {
      expect(isValidJson('{"key": "value"}')).toBe(true)
      expect(isValidJson('[1, 2, 3]')).toBe(true)
    })

    it('should reject invalid JSON', () => {
      expect(isValidJson('{invalid}')).toBe(false)
      expect(isValidJson('{"key": }')).toBe(false)
    })

    it('should accept empty string as valid', () => {
      expect(isValidJson('')).toBe(true)
    })
  })

  describe('Action Config Validation', () => {
    it('should validate HTTP action config', () => {
      const validConfig = {
        actionType: 'http' as const,
        method: 'GET' as const,
        url: 'https://api.test.com'
      }
      
      const result = validateActionConfig(validConfig)
      expect(result.isValid).toBe(true)
    })

    it('should reject HTTP action without URL', () => {
      const invalidConfig = {
        actionType: 'http' as const,
        method: 'GET' as const,
        url: ''
      }
      
      const result = validateActionConfig(invalidConfig)
      expect(result.isValid).toBe(false)
      expect(result.errors.url).toBeDefined()
    })

    it('should validate email action config', () => {
      const validConfig = {
        actionType: 'email' as const,
        recipient: 'test@test.com',
        subject: 'Test Subject',
        body: 'Test body'
      }
      
      const result = validateActionConfig(validConfig)
      expect(result.isValid).toBe(true)
    })
  })

  describe('Trigger Config Validation', () => {
    it('should validate manual trigger', () => {
      const config = { triggerType: 'manual' as const }
      const result = validateTriggerConfig(config)
      expect(result.isValid).toBe(true)
    })

    it('should require webhook URL for webhook trigger', () => {
      const config = { triggerType: 'webhook' as const, webhookUrl: '' }
      const result = validateTriggerConfig(config)
      expect(result.isValid).toBe(false)
    })
  })

  describe('Delay Config Validation', () => {
    it('should validate correct delay config', () => {
      const config = { duration: 5, unit: 'minutes' as const }
      const result = validateDelayConfig(config)
      expect(result.isValid).toBe(true)
    })

    it('should reject zero duration', () => {
      const config = { duration: 0, unit: 'seconds' as const }
      const result = validateDelayConfig(config)
      expect(result.isValid).toBe(false)
    })
  })
})

// ============================================================================
// COMPUTED PROPERTIES TESTS
// ============================================================================

describe('Computed Properties', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    const historyStore = useHistoryStore()
    historyStore.initBaseState([], [])
  })

  it('should track node count correctly', () => {
    const store = useWorkflowStore()
    
    expect(store.nodeCount).toBe(0)
    
    store.addNode('trigger', { x: 100, y: 100 })
    expect(store.nodeCount).toBe(1)
    
    store.addNode('action', { x: 200, y: 200 })
    expect(store.nodeCount).toBe(2)
  })

  it('should track edge count correctly', () => {
    const store = useWorkflowStore()
    const node1 = store.addNode('trigger', { x: 100, y: 100 })
    const node2 = store.addNode('action', { x: 100, y: 200 })
    
    expect(store.edgeCount).toBe(0)
    
    store.addEdge({ source: node1.id, target: node2.id })
    expect(store.edgeCount).toBe(1)
  })

  it('should return selected node correctly', () => {
    const store = useWorkflowStore()
    const node = store.addNode('trigger', { x: 100, y: 100 })
    
    expect(store.selectedNode).toBeNull()
    
    store.selectNode(node.id)
    expect(store.selectedNode?.id).toBe(node.id)
    
    store.selectNode(null)
    expect(store.selectedNode).toBeNull()
  })
})
