<script setup lang="ts">
import { computed } from 'vue'
import { Handle, Position } from '@vue-flow/core'
import type { WorkflowNodeData, DelayConfig } from '@/types'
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

const delayConfig = computed(() => props.data.config as DelayConfig | null)

const delayLabel = computed(() => {
  if (!delayConfig.value) return 'Not configured'
  const { duration, unit } = delayConfig.value
  const unitLabel = duration === 1 ? unit.slice(0, -1) : unit
  return `${duration} ${unitLabel}`
})
</script>

<template>
  <div
    class="workflow-node px-4 py-3 rounded-xl bg-white border-2 min-w-[180px] transition-all duration-200"
    :class="{
      'border-violet-400 shadow-node-hover': selected,
      'border-violet-200 shadow-node hover:shadow-node-hover hover:border-violet-300': !selected,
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
      class="!bg-violet-500 !border-white !border-2"
    />

    <!-- Header -->
    <div class="flex items-center gap-2 mb-2">
      <div class="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-400 to-violet-600 flex items-center justify-center">
        <svg class="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      </div>
      <div class="flex-1 min-w-0">
        <div class="text-xs font-medium text-violet-600 uppercase tracking-wide">Delay</div>
        <div class="font-semibold text-gray-800 truncate">{{ data.label }}</div>
      </div>
      
      <!-- Status indicator -->
      <div v-if="isRunning" class="w-3 h-3 rounded-full bg-blue-500 animate-pulse-soft" />
      <div v-else-if="isSuccess" class="w-3 h-3 rounded-full bg-emerald-500" />
      <div v-else-if="isError" class="w-3 h-3 rounded-full bg-red-500" />
    </div>

    <!-- Content -->
    <div class="text-xs text-gray-500 bg-gray-50 rounded-md px-2 py-1">
      <span class="font-medium">Wait:</span> {{ delayLabel }}
    </div>

    <!-- Configuration badge -->
    <div v-if="!data.isConfigured" class="mt-2 flex items-center gap-1 text-xs text-amber-600">
      <svg class="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
        <path fill-rule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clip-rule="evenodd" />
      </svg>
      Not configured
    </div>

    <!-- Output Handle -->
    <Handle
      id="output"
      type="source"
      :position="Position.Bottom"
      class="!bg-violet-500 !border-white !border-2"
    />
  </div>
</template>

