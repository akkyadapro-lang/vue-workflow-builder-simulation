<script setup lang="ts">
import { computed, ref, watch, nextTick } from 'vue'
import { useExecutionStore, useWorkflowStore } from '@/stores'

const executionStore = useExecutionStore()
const workflowStore = useWorkflowStore()
const logsContainer = ref<HTMLElement | null>(null)

const canRun = computed(() => workflowStore.nodes.length > 0)

const statusColor = computed(() => {
  switch (executionStore.status) {
    case 'running': return 'text-blue-500'
    case 'paused': return 'text-amber-500'
    case 'completed': return 'text-emerald-500'
    case 'error': return 'text-red-500'
    default: return 'text-gray-500'
  }
})

const statusLabel = computed(() => {
  switch (executionStore.status) {
    case 'running': return 'Running'
    case 'paused': return 'Paused'
    case 'completed': return 'Completed'
    case 'error': return 'Error'
    default: return 'Ready'
  }
})

function formatTime(timestamp: string): string {
  return new Date(timestamp).toLocaleTimeString()
}

// Auto-scroll to latest log
watch(
  () => executionStore.logs.length,
  async () => {
    await nextTick()
    if (logsContainer.value) {
      logsContainer.value.scrollTop = logsContainer.value.scrollHeight
    }
  }
)
</script>

<template>
  <div class="h-full flex flex-col bg-white">
    <!-- Header -->
    <div class="p-4 border-b border-gray-100">
      <div class="flex items-center justify-between mb-3">
        <div>
          <h2 class="font-semibold text-gray-800">Run Preview</h2>
          <p class="text-xs text-gray-500">Simulate workflow execution</p>
        </div>
        <div class="flex items-center gap-2">
          <span 
            class="inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium"
            :class="statusColor"
          >
            <span 
              class="w-2 h-2 rounded-full"
              :class="{
                'bg-blue-500 animate-pulse': executionStore.status === 'running',
                'bg-amber-500': executionStore.status === 'paused',
                'bg-emerald-500': executionStore.status === 'completed',
                'bg-red-500': executionStore.status === 'error',
                'bg-gray-400': executionStore.status === 'idle'
              }"
            />
            {{ statusLabel }}
          </span>
        </div>
      </div>

      <!-- Controls -->
      <div class="flex items-center gap-2">
        <!-- Play/Pause -->
        <button
          v-if="executionStore.status === 'idle'"
          @click="executionStore.start()"
          :disabled="!canRun"
          class="flex-1 flex items-center justify-center gap-2 py-2 px-4 bg-gradient-to-r from-emerald-500 to-emerald-600 text-white font-medium rounded-lg hover:from-emerald-600 hover:to-emerald-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
        >
          <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
            <path d="M8 5v14l11-7z" />
          </svg>
          Run
        </button>
        
        <button
          v-else-if="executionStore.status === 'running'"
          @click="executionStore.pause()"
          class="flex-1 flex items-center justify-center gap-2 py-2 px-4 bg-gradient-to-r from-amber-500 to-amber-600 text-white font-medium rounded-lg hover:from-amber-600 hover:to-amber-700 transition-all shadow-sm"
        >
          <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
            <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z" />
          </svg>
          Pause
        </button>
        
        <button
          v-else-if="executionStore.status === 'paused'"
          @click="executionStore.resume()"
          class="flex-1 flex items-center justify-center gap-2 py-2 px-4 bg-gradient-to-r from-blue-500 to-blue-600 text-white font-medium rounded-lg hover:from-blue-600 hover:to-blue-700 transition-all shadow-sm"
        >
          <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
            <path d="M8 5v14l11-7z" />
          </svg>
          Resume
        </button>

        <button
          v-else
          @click="executionStore.reset(); executionStore.start()"
          :disabled="!canRun"
          class="flex-1 flex items-center justify-center gap-2 py-2 px-4 bg-gradient-to-r from-emerald-500 to-emerald-600 text-white font-medium rounded-lg hover:from-emerald-600 hover:to-emerald-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
        >
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Restart
        </button>

        <!-- Step Forward -->
        <button
          @click="executionStore.stepForward()"
          :disabled="!canRun || executionStore.status === 'running' || executionStore.status === 'completed'"
          class="p-2 bg-gray-100 text-gray-600 rounded-lg hover:bg-gray-200 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          title="Step Forward"
        >
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 5l7 7-7 7M5 5l7 7-7 7" />
          </svg>
        </button>

        <!-- Stop -->
        <button
          @click="executionStore.reset()"
          :disabled="executionStore.status === 'idle'"
          class="p-2 bg-gray-100 text-gray-600 rounded-lg hover:bg-gray-200 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          title="Reset"
        >
          <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
            <path d="M6 6h12v12H6z" />
          </svg>
        </button>
      </div>

      <!-- Progress -->
      <div v-if="executionStore.status !== 'idle'" class="mt-3">
        <div class="flex items-center justify-between text-xs text-gray-500 mb-1">
          <span>Progress</span>
          <span>{{ executionStore.currentStepIndex }} / {{ executionStore.executionQueue.length }} nodes</span>
        </div>
        <div class="h-1.5 bg-gray-100 rounded-full overflow-hidden">
          <div 
            class="h-full transition-all duration-300 rounded-full"
            :class="{
              'bg-blue-500': executionStore.status === 'running',
              'bg-amber-500': executionStore.status === 'paused',
              'bg-emerald-500': executionStore.status === 'completed',
              'bg-red-500': executionStore.status === 'error'
            }"
            :style="{ width: `${executionStore.progress}%` }"
          />
        </div>
      </div>

      <!-- Current Node Info -->
      <div v-if="executionStore.currentNode && executionStore.status === 'running'" class="mt-3 p-3 bg-blue-50 rounded-lg border border-blue-100">
        <div class="flex items-center gap-2">
          <div class="w-2 h-2 bg-blue-500 rounded-full animate-pulse" />
          <span class="text-sm font-medium text-blue-700">
            Executing: {{ executionStore.currentNode.data?.label }}
          </span>
        </div>
        <!-- Delay countdown -->
        <div v-if="executionStore.delayRemaining > 0" class="mt-2">
          <div class="flex items-center gap-2 text-blue-600">
            <svg class="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
              <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <span class="text-sm font-mono">
              Waiting: {{ executionStore.delayRemaining }}s remaining
            </span>
          </div>
        </div>
      </div>
    </div>

    <!-- Logs -->
    <div ref="logsContainer" class="flex-1 overflow-y-auto">
      <div v-if="executionStore.logs.length === 0" class="flex items-center justify-center h-full p-6">
        <div class="text-center">
          <div class="w-12 h-12 mx-auto mb-3 rounded-xl bg-gray-100 flex items-center justify-center">
            <svg class="w-6 h-6 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
          </div>
          <h3 class="text-sm font-medium text-gray-700 mb-1">No Logs Yet</h3>
          <p class="text-xs text-gray-500">Run the workflow to see execution logs</p>
        </div>
      </div>

      <div v-else class="divide-y divide-gray-50">
        <div 
          v-for="(log, index) in executionStore.logs" 
          :key="index"
          class="px-4 py-3 hover:bg-gray-50 transition-colors"
        >
          <div class="flex items-start gap-2">
            <!-- Icon -->
            <div 
              class="mt-0.5 w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0"
              :class="{
                'bg-blue-100 text-blue-600': log.type === 'info',
                'bg-emerald-100 text-emerald-600': log.type === 'success',
                'bg-red-100 text-red-600': log.type === 'error',
                'bg-amber-100 text-amber-600': log.type === 'warning'
              }"
            >
              <svg v-if="log.type === 'info'" class="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                <path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clip-rule="evenodd" />
              </svg>
              <svg v-else-if="log.type === 'success'" class="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd" />
              </svg>
              <svg v-else-if="log.type === 'error'" class="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                <path fill-rule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clip-rule="evenodd" />
              </svg>
              <svg v-else class="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                <path fill-rule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clip-rule="evenodd" />
              </svg>
            </div>

            <!-- Content -->
            <div class="flex-1 min-w-0">
              <div class="text-sm text-gray-800">{{ log.message }}</div>
              <div class="text-xs text-gray-400 mt-0.5">{{ formatTime(log.timestamp) }}</div>
              
              <!-- Data preview -->
              <div 
                v-if="log.data" 
                class="mt-2 p-2 bg-gray-50 rounded-md text-xs font-mono text-gray-600 overflow-x-auto"
              >
                <pre class="whitespace-pre-wrap">{{ JSON.stringify(log.data, null, 2) }}</pre>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

