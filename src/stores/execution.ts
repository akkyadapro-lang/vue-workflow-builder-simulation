/**
 * Execution Store
 * 
 * Manages workflow simulation/execution state including:
 * - Execution lifecycle (start, pause, resume, stop)
 * - Node execution status tracking
 * - Conditional branching logic
 * - Execution logging
 * - Delay simulation with countdown
 * 
 * This is a frontend-only simulation that uses mock responses
 * configured in node settings to simulate real workflow execution.
 */

import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { 
  ExecutionStatus, 
  NodeExecutionStatus, 
  ExecutionLog,
  NodeExecutionState,
  DelayConfig,
  WorkflowNode,
  WorkflowEdge
} from '@/types'
import { useWorkflowStore } from './workflow'
import {
  SIMULATION_SPEED,
  NODE_EXECUTION_TIME,
  STEP_TRANSITION_TIME,
  MAX_SIMULATED_DELAY,
  SKIPPED_NODE_TRANSITION,
  ERROR_MESSAGES
} from '@/utils/constants'

export const useExecutionStore = defineStore('execution', () => {
  // ============================================================================
  // STATE
  // ============================================================================
  
  /** Current execution status */
  const status = ref<ExecutionStatus>('idle')
  
  /** ID of the currently executing node */
  const currentNodeId = ref<string | null>(null)
  
  /** Execution state for each node */
  const nodeStates = ref<Record<string, NodeExecutionState>>({})
  
  /** Execution log entries */
  const logs = ref<ExecutionLog[]>([])
  
  /** Timestamp when execution started */
  const startedAt = ref<string | null>(null)
  
  /** Timestamp when execution completed */
  const completedAt = ref<string | null>(null)
  
  /** Queue of node IDs to execute (topological order) */
  const executionQueue = ref<string[]>([])
  
  /** Current index in the execution queue */
  const currentStepIndex = ref(0)
  
  /** Whether execution is paused */
  const isPaused = ref(false)
  
  /** Seconds remaining for delay node countdown */
  const delayRemaining = ref<number>(0)
  
  /** Timer reference for delay countdown */
  const delayTimer = ref<ReturnType<typeof setInterval> | null>(null)
  
  /** Results of condition nodes (for determining branches) */
  const conditionResults = ref<Record<string, boolean>>({})
  
  /** Set of node IDs to skip (wrong branch of condition) */
  const skippedNodes = ref<Set<string>>(new Set())
  
  /** 
   * Execution context - stores outputs from executed nodes
   * Used for resolving template variables like {{trigger.email}}
   */
  const executionContext = ref<Record<string, any>>({})

  // ============================================================================
  // TEMPLATE RESOLUTION
  // ============================================================================

  /**
   * Resolve template variables in a string.
   * Supports patterns like {{trigger.email}}, {{action.response.data}}, etc.
   * 
   * @param template - String containing template variables
   * @returns Resolved string with actual values
   */
  function resolveTemplate(template: string): string {
    if (!template || typeof template !== 'string') return template
    
    return template.replace(/\{\{([^}]+)\}\}/g, (match, path) => {
      const value = getValueFromPath(path.trim())
      if (value !== undefined && value !== null) {
        return typeof value === 'object' ? JSON.stringify(value) : String(value)
      }
      return match // Keep original if not found
    })
  }

  /**
   * Get a value from the execution context using dot notation path.
   * e.g., "trigger.email" or "action.response.status"
   */
  function getValueFromPath(path: string): any {
    const parts = path.split('.')
    const contextKey = parts[0] // e.g., "trigger", "action", "http", etc.
    
    // Try to find the value in execution context
    // Context keys are based on node type or node label
    let contextValue: any = null
    
    // Check by exact key first
    if (executionContext.value[contextKey]) {
      contextValue = executionContext.value[contextKey]
    } else {
      // Try to find by node type (trigger, action, delay, logic)
      // Look for the first node of that type in context
      for (const [key, value] of Object.entries(executionContext.value)) {
        const nodeType = value?._nodeType
        if (nodeType === contextKey || key.toLowerCase().includes(contextKey.toLowerCase())) {
          contextValue = value
          break
        }
      }
    }
    
    if (!contextValue) return undefined
    
    // Navigate the path
    let result = contextValue
    for (let i = 1; i < parts.length; i++) {
      if (result === null || result === undefined) return undefined
      result = result[parts[i]]
    }
    
    return result
  }

  /**
   * Store node output in execution context for template resolution.
   */
  function storeInContext(node: WorkflowNode, output: any) {
    const nodeType = node.data?.nodeType || 'unknown'
    const label = node.data?.label || node.id
    
    // Store with metadata about the node
    const contextEntry = {
      ...output,
      _nodeId: node.id,
      _nodeType: nodeType,
      _label: label
    }
    
    // Store by node ID
    executionContext.value[node.id] = contextEntry
    
    // Also store by node type for easy access (e.g., {{trigger.email}})
    // Only store the first of each type to support simple {{trigger.x}} syntax
    if (!executionContext.value[nodeType]) {
      executionContext.value[nodeType] = contextEntry
    }
    
    // For triggers, also flatten the payload for easy access
    if (nodeType === 'trigger' && output.payload) {
      executionContext.value[nodeType] = {
        ...contextEntry,
        ...output.payload
      }
    }
  }

  // ============================================================================
  // COMPUTED
  // ============================================================================
  
  const isRunning = computed(() => status.value === 'running')
  const isPausedState = computed(() => status.value === 'paused')
  const isCompleted = computed(() => status.value === 'completed')
  const hasError = computed(() => status.value === 'error')

  /** Currently executing node object */
  const currentNode = computed(() => {
    if (!currentNodeId.value) return null
    const workflowStore = useWorkflowStore()
    return workflowStore.getNodeById(currentNodeId.value)
  })

  /** Execution progress percentage */
  const progress = computed(() => {
    if (executionQueue.value.length === 0) return 0
    return Math.round((currentStepIndex.value / executionQueue.value.length) * 100)
  })

  // ============================================================================
  // HELPER FUNCTIONS
  // ============================================================================

  /**
   * Get execution status for a specific node.
   */
  function getNodeStatus(nodeId: string): NodeExecutionStatus {
    return nodeStates.value[nodeId]?.status || 'pending'
  }

  /**
   * Add an entry to the execution log.
   */
  function addLog(
    nodeId: string, 
    message: string, 
    type: ExecutionLog['type'] = 'info',
    data?: unknown
  ) {
    logs.value = [...logs.value, {
      nodeId,
      timestamp: new Date().toISOString(),
      message,
      type,
      data
    }]
  }

  /**
   * Update the execution status of a node.
   */
  function setNodeStatus(
    nodeId: string, 
    nodeStatus: NodeExecutionStatus, 
    output?: unknown, 
    error?: string
  ) {
    nodeStates.value = { 
      ...nodeStates.value, 
      [nodeId]: { status: nodeStatus, output, error } 
    }
  }

  /**
   * Calculate simulated delay time with speed multiplier.
   * Caps at MAX_SIMULATED_DELAY for good UX.
   */
  function getSimulatedDelayMs(config: DelayConfig): number {
    const { duration, unit } = config
    let seconds = duration
    
    switch (unit) {
      case 'minutes': seconds = duration * 60; break
      case 'hours': seconds = duration * 3600; break
      case 'days': seconds = duration * 86400; break
    }
    
    return Math.min(seconds * (1000 / SIMULATION_SPEED), MAX_SIMULATED_DELAY)
  }

  // ============================================================================
  // EXECUTION CONTROL
  // ============================================================================

  /**
   * Start workflow execution.
   * Resets state and begins executing nodes in topological order.
   */
  async function start() {
    const workflowStore = useWorkflowStore()
    
    // Reset execution state
    status.value = 'running'
    nodeStates.value = {}
    logs.value = []
    startedAt.value = new Date().toISOString()
    completedAt.value = null
    currentStepIndex.value = 0
    isPaused.value = false
    delayRemaining.value = 0
    conditionResults.value = {}
    skippedNodes.value = new Set()
    executionContext.value = {}

    // Get execution order
    executionQueue.value = workflowStore.getTopologicalOrder()
    
    if (executionQueue.value.length === 0) {
      addLog('system', `⚠️ ${ERROR_MESSAGES.NO_NODES}`, 'warning')
      status.value = 'completed'
      return
    }

    addLog('system', `🚀 Starting workflow with ${executionQueue.value.length} nodes`, 'info')
    
    // Initialize all nodes as pending
    for (const nodeId of executionQueue.value) {
      setNodeStatus(nodeId, 'pending')
    }

    // Begin execution
    await runNext()
  }

  /**
   * Execute the next node in the queue.
   */
  async function runNext() {
    if (isPaused.value) return
    
    // Check if execution is complete
    if (currentStepIndex.value >= executionQueue.value.length) {
      status.value = 'completed'
      completedAt.value = new Date().toISOString()
      currentNodeId.value = null
      addLog('system', '✅ Workflow execution completed successfully!', 'success')
      return
    }

    const nodeId = executionQueue.value[currentStepIndex.value]
    
    // Handle skipped nodes (wrong branch of condition)
    if (skippedNodes.value.has(nodeId)) {
      const workflowStore = useWorkflowStore()
      const node = workflowStore.getNodeById(nodeId)
      setNodeStatus(nodeId, 'skipped')
      addLog(nodeId, `⏭️ Skipped: ${node?.data?.label || nodeId} (condition branch not taken)`, 'info')
      currentStepIndex.value++
      
      if (status.value === 'running' && !isPaused.value) {
        setTimeout(() => runNext(), SKIPPED_NODE_TRANSITION)
      }
      return
    }
    
    currentNodeId.value = nodeId
    await executeNode(nodeId)
    currentStepIndex.value++
    
    if (status.value === 'running' && !isPaused.value) {
      setTimeout(() => runNext(), STEP_TRANSITION_TIME)
    }
  }

  /**
   * Execute a single node with mock responses.
   */
  async function executeNode(nodeId: string) {
    const workflowStore = useWorkflowStore()
    const node = workflowStore.getNodeById(nodeId)
    
    if (!node) {
      setNodeStatus(nodeId, 'error', undefined, ERROR_MESSAGES.NODE_NOT_FOUND)
      addLog(nodeId, `❌ ${ERROR_MESSAGES.NODE_NOT_FOUND}`, 'error')
      return
    }

    setNodeStatus(nodeId, 'running')
    
    const nodeType = node.data?.nodeType || 'action'
    const config = node.data?.config
    const label = node.data?.label || nodeId

    // Log execution start
    logExecutionStart(nodeId, label, nodeType || 'action', config)

    try {
      // Handle delay nodes specially (show countdown)
      if (nodeType === 'delay' && config && 'duration' in config) {
        await simulateDelay(config as DelayConfig)
      } else {
        await new Promise(resolve => setTimeout(resolve, NODE_EXECUTION_TIME))
      }

      // Execute and get result
      const result = await simulateNodeExecution(node)
      setNodeStatus(nodeId, 'success', result)
      
      // Store result in execution context for template resolution
      storeInContext(node, result)
      
      // Log completion and handle branching
      logExecutionComplete(nodeId, label, nodeType || 'action', config, result)
      
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'
      setNodeStatus(nodeId, 'error', undefined, errorMessage)
      addLog(nodeId, `❌ Error: ${errorMessage}`, 'error')
      status.value = 'error'
    }
  }

  /**
   * Log the start of node execution.
   * Resolves template variables for display.
   */
  function logExecutionStart(nodeId: string, label: string, nodeType: string, config: any) {
    switch (nodeType) {
      case 'trigger':
        addLog(nodeId, `⚡ Trigger activated: ${label}`, 'info')
        break
      case 'action':
        if (config && 'actionType' in config) {
          switch (config.actionType) {
            case 'http': {
              const resolvedUrl = resolveTemplate(config.url)
              addLog(nodeId, `🌐 HTTP ${config.method} → ${resolvedUrl}`, 'info')
              break
            }
            case 'email': {
              const resolvedRecipient = resolveTemplate(config.recipient)
              addLog(nodeId, `📧 Sending email to: ${resolvedRecipient}`, 'info')
              break
            }
            case 'sms': {
              const resolvedRecipient = resolveTemplate(config.recipient)
              addLog(nodeId, `📱 Sending SMS to: ${resolvedRecipient}`, 'info')
              break
            }
          }
        } else {
          addLog(nodeId, `▶️ Executing action: ${label}`, 'info')
        }
        break
      case 'logic':
        addLog(nodeId, `🔀 Evaluating condition: ${label}`, 'info')
        break
      case 'delay':
        if (config && 'duration' in config) {
          addLog(nodeId, `⏳ Starting delay: ${config.duration} ${config.unit}`, 'info')
        }
        break
    }
  }

  /**
   * Log execution completion and handle condition branching.
   * Resolves template variables for display.
   */
  function logExecutionComplete(nodeId: string, label: string, nodeType: string, config: any, result: any) {
    switch (nodeType) {
      case 'trigger':
        addLog(nodeId, '✅ Trigger fired successfully', 'success', result)
        break
      case 'action':
        if (config && 'actionType' in config) {
          switch (config.actionType) {
            case 'http': {
              const statusOk = result.status < 400
              addLog(nodeId, `${statusOk ? '✅' : '⚠️'} HTTP Response: ${result.status} ${result.statusText}`, statusOk ? 'success' : 'warning', result)
              break
            }
            case 'email': {
              const resolvedRecipient = resolveTemplate(config.recipient)
              addLog(nodeId, `✅ Email sent to ${resolvedRecipient}`, 'success', result)
              break
            }
            case 'sms': {
              const resolvedRecipient = resolveTemplate(config.recipient)
              const resolvedMessage = resolveTemplate(config.message)
              addLog(nodeId, `✅ SMS delivered to ${resolvedRecipient}`, 'success', { ...result, resolvedMessage })
              break
            }
          }
        } else {
          addLog(nodeId, `✅ Action completed: ${label}`, 'success', result)
        }
        break
      case 'logic':
        if (result.evaluatedTo !== undefined) {
          const mockIndicator = result.mockConfigured ? ' (mocked)' : ''
          addLog(nodeId, `✅ Condition evaluated to: ${result.evaluatedTo.toUpperCase()}${mockIndicator}`, 'success', result)
          handleConditionBranching(nodeId, result.conditionMet)
        } else {
          addLog(nodeId, '✅ Logic completed', 'success', result)
        }
        break
      case 'delay':
        addLog(nodeId, '✅ Delay completed', 'success', result)
        break
    }
  }

  // ============================================================================
  // BRANCHING LOGIC
  // ============================================================================

  /**
   * Handle condition node branching.
   * Marks nodes on the non-taken branch as skipped.
   */
  function handleConditionBranching(conditionNodeId: string, result: boolean) {
    const workflowStore = useWorkflowStore()
    
    // Find outgoing edges from this condition
    const outgoingEdges = workflowStore.edges.filter(e => e.source === conditionNodeId)
    
    // Identify branches by handle ID
    const trueBranchEdge = outgoingEdges.find(e => e.sourceHandle === 'true')
    const falseBranchEdge = outgoingEdges.find(e => e.sourceHandle === 'false')
    
    // Determine which branch to skip
    const branchToSkip = result ? falseBranchEdge : trueBranchEdge
    const branchTaken = result ? 'TRUE' : 'FALSE'
    
    if (branchToSkip) {
      // Find all descendants on the skipped branch
      const nodesToSkip = getAllDescendants(branchToSkip.target, workflowStore.edges)
      
      for (const nodeId of nodesToSkip) {
        skippedNodes.value.add(nodeId)
      }
      
      if (nodesToSkip.length > 0) {
        addLog(conditionNodeId, `🔀 Taking ${branchTaken} branch, skipping ${nodesToSkip.length} node(s)`, 'info')
      }
    }
    
    conditionResults.value[conditionNodeId] = result
  }
  
  /**
   * Get all descendant nodes from a starting node using BFS.
   */
  function getAllDescendants(startNodeId: string, edges: WorkflowEdge[]): string[] {
    const descendants: string[] = [startNodeId]
    const visited = new Set<string>([startNodeId])
    const queue = [startNodeId]
    
    while (queue.length > 0) {
      const current = queue.shift()!
      const outgoing = edges.filter((e: WorkflowEdge) => e.source === current)
      
      for (const edge of outgoing) {
        if (!visited.has(edge.target)) {
          visited.add(edge.target)
          descendants.push(edge.target)
          queue.push(edge.target)
        }
      }
    }
    
    return descendants
  }

  // ============================================================================
  // DELAY SIMULATION
  // ============================================================================

  /**
   * Simulate a delay node with visual countdown.
   */
  async function simulateDelay(config: DelayConfig) {
    const totalMs = getSimulatedDelayMs(config)
    const totalSeconds = Math.ceil(totalMs / 1000)
    delayRemaining.value = totalSeconds

    return new Promise<void>((resolve) => {
      delayTimer.value = setInterval(() => {
        if (isPaused.value) return
        
        delayRemaining.value--
        
        if (delayRemaining.value <= 0) {
          if (delayTimer.value) {
            clearInterval(delayTimer.value)
            delayTimer.value = null
          }
          delayRemaining.value = 0
          resolve()
        }
      }, 1000)

      // Backup timeout
      setTimeout(() => {
        if (delayTimer.value) {
          clearInterval(delayTimer.value)
          delayTimer.value = null
        }
        delayRemaining.value = 0
        resolve()
      }, totalMs)
    })
  }

  // ============================================================================
  // NODE EXECUTION SIMULATION
  // ============================================================================

  /**
   * Simulate node execution using configured mock responses.
   */
  async function simulateNodeExecution(node: WorkflowNode) {
    const config = node.data?.config

    switch (node.data?.nodeType) {
      case 'trigger':
        return simulateTrigger(config)
      case 'action':
        return simulateAction(config)
      case 'logic':
        return simulateLogic(config)
      case 'delay':
        return simulateDelayResult(config)
      default:
        return { executed: true }
    }
  }

  function simulateTrigger(config: any) {
    if (config && 'triggerType' in config) {
      const mockPayload = config.mockResponse?.payload
      let parsedPayload = {}
      
      if (mockPayload) {
        try {
          parsedPayload = JSON.parse(mockPayload)
        } catch {
          parsedPayload = { raw: mockPayload }
        }
      }
      
      return { 
        triggered: true, 
        timestamp: new Date().toISOString(),
        source: config.triggerType,
        payload: parsedPayload
      }
    }
    
    return { 
      triggered: true, 
      timestamp: new Date().toISOString(),
      source: 'manual'
    }
  }

  function simulateAction(config: any) {
    if (!config || !('actionType' in config)) {
      return { executed: true }
    }

    switch (config.actionType) {
      case 'http': {
        const mockHttp = config.mockResponse
        
        if (mockHttp?.shouldFail) {
          throw new Error(mockHttp.errorMessage || 'HTTP request failed')
        }
        
        let responseBody = { success: true, message: 'Request completed successfully' }
        if (mockHttp?.responseBody) {
          try {
            responseBody = JSON.parse(mockHttp.responseBody)
          } catch {
            responseBody = { raw: mockHttp.responseBody } as any
          }
        }
        
        return { 
          status: mockHttp?.statusCode || 200, 
          statusText: (mockHttp?.statusCode || 200) >= 400 ? 'Error' : 'OK',
          body: responseBody,
          url: config.url,
          method: config.method,
          duration: '245ms'
        }
      }
      
      case 'email': {
        const mockEmail = config.mockResponse
        if (mockEmail?.shouldFail) {
          throw new Error(mockEmail.errorMessage || 'Email delivery failed')
        }
        
        // Resolve template variables for realistic simulation
        const resolvedRecipient = resolveTemplate(config.recipient)
        const resolvedSubject = resolveTemplate(config.subject)
        const resolvedBody = resolveTemplate(config.body || '')
        
        return { 
          sent: true, 
          messageId: `msg_${Date.now()}`,
          recipient: resolvedRecipient,
          subject: resolvedSubject,
          body: resolvedBody,
          timestamp: new Date().toISOString()
        }
      }
      
      case 'sms': {
        const mockSms = config.mockResponse
        if (mockSms?.shouldFail) {
          throw new Error(mockSms.errorMessage || 'SMS delivery failed')
        }
        
        // Resolve template variables for realistic simulation
        const resolvedRecipient = resolveTemplate(config.recipient)
        const resolvedMessage = resolveTemplate(config.message || '')
        
        return { 
          sent: true,
          messageId: `sms_${Date.now()}`,
          recipient: resolvedRecipient,
          message: resolvedMessage,
          segments: Math.ceil(resolvedMessage.length / 160) || 1,
          timestamp: new Date().toISOString()
        }
      }
      
      default:
        return { executed: true }
    }
  }

  function simulateLogic(config: any) {
    if (!config || !('logicType' in config)) {
      return { evaluated: true }
    }

    switch (config.logicType) {
      case 'condition': {
        const mockCondition = config.mockResponse
        let result: boolean
        
        if (mockCondition?.result !== undefined) {
          result = mockCondition.result
        } else {
          result = Math.random() > 0.5
        }
        
        return { 
          conditionMet: result, 
          evaluatedTo: result ? 'true' : 'false',
          field: config.field,
          operator: config.operator,
          expectedValue: config.value,
          mockConfigured: mockCondition?.result !== undefined
        }
      }
      
      case 'transform':
        return { 
          transformed: true, 
          inputField: config.inputField,
          outputField: config.outputField,
          transformation: config.transformation
        }
      
      default:
        return { evaluated: true }
    }
  }

  function simulateDelayResult(config: any) {
    if (config && 'duration' in config) {
      return { 
        delayed: true, 
        duration: config.duration, 
        unit: config.unit,
        completedAt: new Date().toISOString()
      }
    }
    return { delayed: true }
  }

  // ============================================================================
  // EXECUTION CONTROL ACTIONS
  // ============================================================================

  /**
   * Pause execution.
   */
  function pause() {
    if (status.value === 'running') {
      isPaused.value = true
      status.value = 'paused'
      addLog('system', '⏸️ Execution paused', 'warning')
    }
  }

  /**
   * Resume execution after pause.
   */
  function resume() {
    if (status.value === 'paused') {
      isPaused.value = false
      status.value = 'running'
      addLog('system', '▶️ Execution resumed', 'info')
      runNext()
    }
  }

  /**
   * Execute a single step (for step-by-step debugging).
   */
  async function stepForward() {
    const workflowStore = useWorkflowStore()
    
    // Initialize if starting fresh
    if (status.value === 'idle') {
      status.value = 'paused'
      nodeStates.value = {}
      logs.value = []
      startedAt.value = new Date().toISOString()
      completedAt.value = null
      currentStepIndex.value = 0
      isPaused.value = true
      delayRemaining.value = 0
      conditionResults.value = {}
      skippedNodes.value = new Set()
      executionContext.value = {}

      executionQueue.value = workflowStore.getTopologicalOrder()
      
      if (executionQueue.value.length === 0) {
        addLog('system', `⚠️ ${ERROR_MESSAGES.NO_NODES}`, 'warning')
        status.value = 'completed'
        return
      }

      addLog('system', `🚀 Step-by-step execution with ${executionQueue.value.length} nodes`, 'info')

      for (const nodeId of executionQueue.value) {
        setNodeStatus(nodeId, 'pending')
      }
    }

    // Execute one step
    if (status.value === 'paused' || status.value === 'running') {
      if (currentStepIndex.value >= executionQueue.value.length) {
        completeExecution()
        return
      }

      const nodeId = executionQueue.value[currentStepIndex.value]
      
      // Handle skipped nodes
      if (skippedNodes.value.has(nodeId)) {
        const node = workflowStore.getNodeById(nodeId)
        setNodeStatus(nodeId, 'skipped')
        addLog(nodeId, `⏭️ Skipped: ${node?.data?.label || nodeId} (condition branch not taken)`, 'info')
        currentStepIndex.value++
        
        if (currentStepIndex.value >= executionQueue.value.length) {
          completeExecution()
        }
        return
      }

      isPaused.value = false
      status.value = 'running'
      currentNodeId.value = nodeId
      
      await executeNode(nodeId)
      currentStepIndex.value++
      
      // Re-pause after step
      isPaused.value = true
      status.value = 'paused'

      if (currentStepIndex.value >= executionQueue.value.length) {
        completeExecution()
      }
    }
  }

  /**
   * Mark execution as complete.
   */
  function completeExecution() {
    status.value = 'completed'
    completedAt.value = new Date().toISOString()
    currentNodeId.value = null
    addLog('system', '✅ Workflow execution completed!', 'success')
  }

  /**
   * Stop and reset execution.
   */
  function stop() {
    cleanupTimer()
    status.value = 'idle'
    currentNodeId.value = null
    isPaused.value = false
    delayRemaining.value = 0
    completedAt.value = new Date().toISOString()
    addLog('system', '⏹️ Execution stopped', 'warning')
  }

  /**
   * Reset all execution state.
   */
  function reset() {
    cleanupTimer()
    status.value = 'idle'
    currentNodeId.value = null
    nodeStates.value = {}
    logs.value = []
    startedAt.value = null
    completedAt.value = null
    executionQueue.value = []
    currentStepIndex.value = 0
    isPaused.value = false
    delayRemaining.value = 0
    conditionResults.value = {}
    skippedNodes.value = new Set()
    executionContext.value = {}
  }

  /**
   * Cleanup delay timer.
   */
  function cleanupTimer() {
    if (delayTimer.value) {
      clearInterval(delayTimer.value)
      delayTimer.value = null
    }
  }

  // ============================================================================
  // EXPORTS
  // ============================================================================

  return {
    // State
    status,
    currentNodeId,
    nodeStates,
    logs,
    startedAt,
    completedAt,
    executionQueue,
    currentStepIndex,
    delayRemaining,
    executionContext, // Stores outputs from executed nodes

    // Computed
    isRunning,
    isPausedState,
    isCompleted,
    hasError,
    currentNode,
    progress,

    // Actions
    getNodeStatus,
    start,
    pause,
    resume,
    stepForward,
    stop,
    reset,
    addLog
  }
})
