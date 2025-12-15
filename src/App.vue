<script setup lang="ts">
import { ref, onMounted, watch } from 'vue'
import Toolbar from './components/Toolbar.vue'
import NodePalette from './components/NodePalette.vue'
import WorkflowCanvas from './components/WorkflowCanvas.vue'
import ConfigPanel from './components/ConfigPanel.vue'
import ExecutionPanel from './components/ExecutionPanel.vue'
import { useWorkflowStore, useHistoryStore } from '@/stores'

const workflowStore = useWorkflowStore()
const historyStore = useHistoryStore()

const activeRightPanel = ref<'config' | 'execution'>('config')

// Auto-switch to config panel when a node is selected
watch(() => workflowStore.selectedNodeId, (nodeId) => {
  if (nodeId) {
    activeRightPanel.value = 'config'
  }
})

onMounted(() => {
  // Try to load saved workflow
  const loaded = workflowStore.loadFromStorage()
  
  if (!loaded) {
    // Initialize empty history with base state
    historyStore.initBaseState([], [])
  }
})
</script>

<template>
  <div class="h-screen w-screen flex flex-col bg-gray-50 overflow-hidden">
    <!-- Toolbar -->
    <Toolbar />

    <!-- Main Content -->
    <div class="flex-1 flex overflow-hidden">
      <!-- Left Sidebar: Node Palette -->
      <aside class="w-72 bg-white border-r border-gray-100 flex flex-col overflow-hidden">
        <div class="p-4 border-b border-gray-100">
          <h2 class="text-sm font-semibold text-gray-800">Node Palette</h2>
          <p class="text-xs text-gray-500 mt-0.5">Drag nodes to the canvas</p>
        </div>
        <div class="flex-1 overflow-y-auto">
          <NodePalette />
        </div>
      </aside>

      <!-- Canvas -->
      <main class="flex-1 relative">
        <WorkflowCanvas />
      </main>

      <!-- Right Sidebar: Config / Execution -->
      <aside class="w-80 bg-white border-l border-gray-100 flex flex-col">
        <!-- Panel Tabs -->
        <div class="flex border-b border-gray-100">
          <button
            @click="activeRightPanel = 'config'"
            class="flex-1 px-4 py-3 text-sm font-medium transition-all relative"
            :class="activeRightPanel === 'config' 
              ? 'text-primary-600' 
              : 'text-gray-500 hover:text-gray-700'"
          >
            Configure
            <span 
              v-if="activeRightPanel === 'config'"
              class="absolute bottom-0 left-0 right-0 h-0.5 bg-primary-500"
            />
          </button>
          <button
            @click="activeRightPanel = 'execution'"
            class="flex-1 px-4 py-3 text-sm font-medium transition-all relative"
            :class="activeRightPanel === 'execution' 
              ? 'text-primary-600' 
              : 'text-gray-500 hover:text-gray-700'"
          >
            Run Preview
            <span 
              v-if="activeRightPanel === 'execution'"
              class="absolute bottom-0 left-0 right-0 h-0.5 bg-primary-500"
            />
          </button>
        </div>

        <!-- Panel Content -->
        <div class="flex-1 min-h-0">
          <ConfigPanel v-if="activeRightPanel === 'config'" />
          <ExecutionPanel v-else />
        </div>
      </aside>
    </div>
  </div>
</template>

