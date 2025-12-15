<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch } from 'vue'
import { VueFlow, useVueFlow, ConnectionMode } from '@vue-flow/core'
import { Background } from '@vue-flow/background'
import { Controls } from '@vue-flow/controls'
import { MiniMap } from '@vue-flow/minimap'
import type { Connection, NodeDragEvent } from '@vue-flow/core'
import { nodeTypes } from './nodes'
import { useWorkflowStore, useHistoryStore, useExecutionStore } from '@/stores'
import type { NodeType, WorkflowNode, WorkflowEdge } from '@/types'
import { deepClone } from '@/utils/constants'

const workflowStore = useWorkflowStore()
const historyStore = useHistoryStore()
const executionStore = useExecutionStore()

// Local state for VueFlow (VueFlow needs to mutate these directly)
const nodes = ref<WorkflowNode[]>([])
const edges = ref<WorkflowEdge[]>([])

const { 
  onConnect, 
  onNodesChange, 
  onEdgesChange, 
  onNodeDragStop,
  onPaneReady,
  fitView,
  project
} = useVueFlow()

const vueFlowRef = ref<HTMLElement | null>(null)

// Initialize from store
onMounted(() => {
  // Deep clone to avoid proxy issues with VueFlow
  nodes.value = deepClone(workflowStore.nodes)
  edges.value = deepClone(workflowStore.edges)
})

// Sync store changes to local state (for undo/redo, import, config changes, etc.)
watch(
  () => workflowStore.nodes,
  (storeNodes) => {
    // Handle additions and removals
    const storeIds = new Set(storeNodes.map(n => n.id))
    
    // Remove nodes that no longer exist in store
    nodes.value = nodes.value.filter(n => storeIds.has(n.id))
    
    // Update existing nodes and add new ones
    storeNodes.forEach(storeNode => {
      const localIndex = nodes.value.findIndex(n => n.id === storeNode.id)
      const clonedData = deepClone(storeNode.data)
      
      if (localIndex !== -1) {
        // Update existing node's data in place (keeps VueFlow's internal state)
        nodes.value[localIndex].data = clonedData
        nodes.value[localIndex].type = storeNode.type
        // Don't update position - let VueFlow manage it during drag
      } else {
        // Add new node
        nodes.value.push(deepClone(storeNode))
      }
    })
  },
  { deep: true }
)

watch(
  () => workflowStore.edges,
  (storeEdges) => {
    edges.value = deepClone(storeEdges)
  },
  { deep: true }
)

// Handle connections
onConnect((connection: Connection) => {
  if (connection.source && connection.target) {
    try {
      const newEdge = workflowStore.addEdge({
        source: connection.source,
        target: connection.target,
        sourceHandle: connection.sourceHandle || undefined,
        targetHandle: connection.targetHandle || undefined,
        label: connection.sourceHandle === 'true' ? 'True' : 
               connection.sourceHandle === 'false' ? 'False' : undefined,
        labelStyle: { fill: '#64748b', fontWeight: 500 },
        labelBgStyle: { fill: 'white' },
        animated: false
      })
      // Add to local state
      edges.value = [...edges.value, deepClone(newEdge)]
    } catch (error) {
      console.error('Failed to add edge:', error)
    }
  }
})

// Handle node changes (selection, removal, position)
onNodesChange((changes) => {
  for (const change of changes) {
    if (change.type === 'select' && 'selected' in change) {
      if (change.selected) {
        workflowStore.selectNode(change.id)
      }
    }
    if (change.type === 'remove') {
      workflowStore.removeNode(change.id)
    }
    if (change.type === 'position' && 'position' in change && change.position) {
      // Update position in local nodes
      const node = nodes.value.find(n => n.id === change.id)
      if (node && change.position) {
        node.position = change.position
      }
    }
  }
})

// Handle edge changes
onEdgesChange((changes) => {
  for (const change of changes) {
    if (change.type === 'remove') {
      workflowStore.removeEdge(change.id)
    }
  }
})

// Handle node drag stop (batch position updates to store)
onNodeDragStop((event: NodeDragEvent) => {
  const updates = event.nodes.map(node => ({
    id: node.id,
    position: { ...node.position }
  }))
  workflowStore.batchUpdateNodes(updates)
})

// Pane ready handler
onPaneReady(() => {
  if (nodes.value.length > 0) {
    setTimeout(() => fitView({ padding: 0.2 }), 100)
  }
})

// Handle drop from palette
function onDrop(event: DragEvent) {
  event.preventDefault()
  
  const nodeType = event.dataTransfer?.getData('application/node-type') as NodeType
  if (!nodeType) return
  
  const bounds = vueFlowRef.value?.getBoundingClientRect()
  if (!bounds) return

  const position = project({
    x: event.clientX - bounds.left,
    y: event.clientY - bounds.top
  })

  // Snap to grid (20px)
  position.x = Math.round(position.x / 20) * 20
  position.y = Math.round(position.y / 20) * 20

  // Add to store first
  const newNode = workflowStore.addNode(nodeType, position)
  
  // Then add to local VueFlow state
  nodes.value = [...nodes.value, deepClone(newNode)]
}

function onDragOver(event: DragEvent) {
  event.preventDefault()
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = 'move'
  }
}

// Keyboard shortcuts
function handleKeyDown(event: KeyboardEvent) {
  // Ignore if typing in input
  if ((event.target as HTMLElement).tagName === 'INPUT' || 
      (event.target as HTMLElement).tagName === 'TEXTAREA') {
    return
  }

  // Undo: Ctrl/Cmd + Z
  if ((event.ctrlKey || event.metaKey) && event.key === 'z' && !event.shiftKey) {
    event.preventDefault()
    const state = historyStore.undo()
    if (state) {
      workflowStore.setNodes(state.nodes)
      workflowStore.setEdges(state.edges)
      nodes.value = deepClone(state.nodes)
      edges.value = deepClone(state.edges)
    }
  }

  // Redo: Ctrl/Cmd + Shift + Z
  if ((event.ctrlKey || event.metaKey) && event.key === 'z' && event.shiftKey) {
    event.preventDefault()
    const state = historyStore.redo()
    if (state) {
      workflowStore.setNodes(state.nodes)
      workflowStore.setEdges(state.edges)
      nodes.value = deepClone(state.nodes)
      edges.value = deepClone(state.edges)
    }
  }

  // Duplicate: Ctrl/Cmd + D
  if ((event.ctrlKey || event.metaKey) && event.key === 'd') {
    event.preventDefault()
    if (workflowStore.selectedNodeId) {
      const newNode = workflowStore.duplicateNode(workflowStore.selectedNodeId)
      if (newNode) {
        nodes.value = [...nodes.value, deepClone(newNode)]
      }
    }
  }

  // Delete: Backspace or Delete
  if (event.key === 'Backspace' || event.key === 'Delete') {
    if (workflowStore.selectedNodeId) {
      event.preventDefault()
      const nodeId = workflowStore.selectedNodeId
      workflowStore.removeNode(nodeId)
      nodes.value = nodes.value.filter(n => n.id !== nodeId)
      edges.value = edges.value.filter(e => e.source !== nodeId && e.target !== nodeId)
    }
  }

  // Deselect: Escape
  if (event.key === 'Escape') {
    workflowStore.selectNode(null)
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeyDown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeyDown)
})

// Get node color for minimap
function getNodeColor(node: WorkflowNode) {
  const colors: Record<NodeType, string> = {
    trigger: '#10b981',
    action: '#3b82f6',
    logic: '#f59e0b',
    delay: '#8b5cf6'
  }
  const nodeType = node.data?.nodeType
  return nodeType ? colors[nodeType] : '#94a3b8'
}

// Check if we should show empty state
const showEmptyState = ref(true)
watch(
  () => nodes.value.length,
  (length) => {
    showEmptyState.value = length === 0 && executionStore.status === 'idle'
  },
  { immediate: true }
)
</script>

<template>
  <div 
    ref="vueFlowRef"
    class="w-full h-full relative"
    @drop="onDrop"
    @dragover="onDragOver"
  >
    <VueFlow
      v-model:nodes="nodes"
      v-model:edges="edges"
      :node-types="(nodeTypes as any)"
      :default-viewport="workflowStore.viewport"
      :snap-to-grid="true"
      :snap-grid="[20, 20]"
      :connection-mode="ConnectionMode.Loose"
      :delete-key-code="null"
      fit-view-on-init
      class="bg-canvas-bg"
      @viewport-change="workflowStore.setViewport"
    >
      <Background pattern-color="#e2e8f0" :gap="20" />
      
      <MiniMap 
        :node-color="getNodeColor"
        :node-stroke-width="3"
        pannable
        zoomable
        class="!bg-white/90 !border !border-gray-200"
      />
      
      <Controls 
        :show-fit-view="true"
        :show-interactive="true"
        class="!bg-white !border !border-gray-200"
      />
    </VueFlow>

    <!-- Empty state overlay -->
    <div 
      v-if="showEmptyState"
      class="absolute inset-0 flex items-center justify-center pointer-events-none z-10"
    >
      <div class="text-center">
        <div class="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-primary-100 to-primary-200 flex items-center justify-center">
          <svg class="w-8 h-8 text-primary-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
          </svg>
        </div>
        <h3 class="text-lg font-semibold text-gray-700 mb-1">Start Building</h3>
        <p class="text-sm text-gray-500 max-w-xs">
          Drag nodes from the sidebar to create your workflow
        </p>
      </div>
    </div>
  </div>
</template>
