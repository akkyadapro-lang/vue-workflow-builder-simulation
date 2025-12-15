<script setup lang="ts">
import { computed } from 'vue'
import { Handle, Position } from '@vue-flow/core'
import type { WorkflowNodeData, LogicConfig } from '@/types'
import { useExecutionStore } from '@/stores'

interface Props {
  id: string
  data: WorkflowNodeData
  selected?: boolean
}

const props = defineProps<Props>()
const executionStore = useExecutionStore()

const nodeStatus = computed(() => executionStore.getNodeStatus(props.id))
const isRunning = computed(() => nodeStatus.value === 'running')
const isSuccess = computed(() => nodeStatus.value === 'success')
const isError = computed(() => nodeStatus.value === 'error')

const logicConfig = computed(() => props.data.config as LogicConfig | null)

const logicTypeLabel = computed(() => {
  if (!logicConfig.value) return 'Condition'
  return logicConfig.value.logicType === 'transform' ? 'Transform' : 'Condition'
})

const logicDetails = computed(() => {
  if (!logicConfig.value) return 'Click to configure'
  if (logicConfig.value.logicType === 'condition') {
    return `${logicConfig.value.field} ${logicConfig.value.operator} "${logicConfig.value.value}"`
  }
  return `${logicConfig.value.inputField} → ${logicConfig.value.transformation}`
})

const isCondition = computed(() => {
  return !logicConfig.value || logicConfig.value.logicType === 'condition'
})
</script>

<template>
  <div
    class="workflow-node px-4 py-3 rounded-xl bg-white border-2 min-w-[180px] transition-all duration-200"
    :class="{
      'border-amber-400 shadow-node-hover': selected,
      'border-amber-200 shadow-node hover:shadow-node-hover hover:border-amber-300': !selected,
      'running': isRunning,
      'success': isSuccess,
      'error': isError,
    }"
  >
    <!-- Input Handle -->
    <Handle
      id="input"
      type="target"
      :position="Position.Top"
      class="!bg-amber-500 !border-white !border-2"
    />

    <!-- Header -->
    <div class="flex items-center gap-2 mb-2">
      <div class="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center">
        <!-- Condition Icon -->
        <svg v-if="isCondition" class="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <!-- Transform Icon -->
        <svg v-else class="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
        </svg>
      </div>
      <div class="flex-1 min-w-0">
        <div class="text-xs font-medium text-amber-600 uppercase tracking-wide">Logic</div>
        <div class="font-semibold text-gray-800 truncate">{{ data.label }}</div>
      </div>
      
      <!-- Status indicator -->
      <div v-if="isRunning" class="w-3 h-3 rounded-full bg-blue-500 animate-pulse-soft" />
      <div v-else-if="isSuccess" class="w-3 h-3 rounded-full bg-emerald-500" />
      <div v-else-if="isError" class="w-3 h-3 rounded-full bg-red-500" />
    </div>

    <!-- Content -->
    <div class="text-xs text-gray-500 bg-gray-50 rounded-md px-2 py-1 space-y-0.5">
      <div><span class="font-medium">Type:</span> {{ logicTypeLabel }}</div>
      <div class="truncate">{{ logicDetails }}</div>
    </div>

    <!-- Configuration badge -->
    <div v-if="!data.isConfigured" class="mt-2 flex items-center gap-1 text-xs text-amber-600">
      <svg class="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
        <path fill-rule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clip-rule="evenodd" />
      </svg>
      Not configured
    </div>

    <!-- Output Handles - True/False for conditions -->
    <div v-if="isCondition" class="flex justify-between items-center mt-3 pt-2 border-t border-gray-100 pb-4">
      <div class="flex items-center gap-1.5">
        <div class="w-3 h-3 rounded-full bg-emerald-500 border-2 border-white shadow-sm"></div>
        <span class="text-xs font-semibold text-emerald-700">True</span>
      </div>
      <div class="flex items-center gap-1.5">
        <span class="text-xs font-semibold text-red-700">False</span>
        <div class="w-3 h-3 rounded-full bg-red-500 border-2 border-white shadow-sm"></div>
      </div>
    </div>
    
    <!-- Actual handles for connections (positioned at bottom) -->
    <Handle
      v-if="isCondition"
      id="true"
      type="source"
      :position="Position.Bottom"
      class="!bg-emerald-500 !border-white !border-2"
      style="left: 25%;"
    />
    <Handle
      v-if="isCondition"
      id="false"
      type="source"
      :position="Position.Bottom"
      class="!bg-red-500 !border-white !border-2"
      style="left: 75%;"
    />

    <!-- Single output for transform -->
    <Handle
      v-if="!isCondition"
      id="output"
      type="source"
      :position="Position.Bottom"
      class="!bg-amber-500 !border-white !border-2"
    />
  </div>
</template>

