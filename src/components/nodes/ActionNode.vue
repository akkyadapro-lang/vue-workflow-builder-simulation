<script setup lang="ts">
import { computed } from 'vue'
import { Handle, Position } from '@vue-flow/core'
import type { WorkflowNodeData, ActionConfig } from '@/types'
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

const actionConfig = computed(() => props.data.config as ActionConfig | null)

const actionTypeLabel = computed(() => {
  if (!actionConfig.value) return 'Not set'
  switch (actionConfig.value.actionType) {
    case 'http': return 'HTTP Request'
    case 'email': return 'Send Email'
    case 'sms': return 'Send SMS'
    default: return 'Not set'
  }
})

const actionDetails = computed(() => {
  if (!actionConfig.value) return ''
  switch (actionConfig.value.actionType) {
    case 'http': return `${actionConfig.value.method} ${actionConfig.value.url?.slice(0, 25) || '...'}`
    case 'email': return actionConfig.value.recipient || 'No recipient'
    case 'sms': return actionConfig.value.recipient || 'No recipient'
    default: return ''
  }
})

const actionIcon = computed(() => {
  if (!actionConfig.value) return 'bolt'
  switch (actionConfig.value.actionType) {
    case 'http': return 'globe'
    case 'email': return 'envelope'
    case 'sms': return 'chat'
    default: return 'bolt'
  }
})
</script>

<template>
  <div
    class="workflow-node px-4 py-3 rounded-xl bg-white border-2 min-w-[180px] transition-all duration-200"
    :class="{
      'border-blue-400 shadow-node-hover': selected,
      'border-blue-200 shadow-node hover:shadow-node-hover hover:border-blue-300': !selected,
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
      class="!bg-blue-500 !border-white !border-2"
    />

    <!-- Header -->
    <div class="flex items-center gap-2 mb-2">
      <div class="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center">
        <!-- HTTP Icon -->
        <svg v-if="actionIcon === 'globe'" class="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
        </svg>
        <!-- Email Icon -->
        <svg v-else-if="actionIcon === 'envelope'" class="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
        </svg>
        <!-- SMS Icon -->
        <svg v-else-if="actionIcon === 'chat'" class="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
        </svg>
        <!-- Default Icon -->
        <svg v-else class="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
        </svg>
      </div>
      <div class="flex-1 min-w-0">
        <div class="text-xs font-medium text-blue-600 uppercase tracking-wide">Action</div>
        <div class="font-semibold text-gray-800 truncate">{{ data.label }}</div>
      </div>
      
      <!-- Status indicator -->
      <div v-if="isRunning" class="w-3 h-3 rounded-full bg-blue-500 animate-pulse-soft" />
      <div v-else-if="isSuccess" class="w-3 h-3 rounded-full bg-emerald-500" />
      <div v-else-if="isError" class="w-3 h-3 rounded-full bg-red-500" />
    </div>

    <!-- Content -->
    <div class="text-xs text-gray-500 bg-gray-50 rounded-md px-2 py-1 space-y-0.5">
      <div><span class="font-medium">Type:</span> {{ actionTypeLabel }}</div>
      <div v-if="actionDetails" class="truncate"><span class="font-medium">Details:</span> {{ actionDetails }}</div>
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
      class="!bg-blue-500 !border-white !border-2"
    />
  </div>
</template>

