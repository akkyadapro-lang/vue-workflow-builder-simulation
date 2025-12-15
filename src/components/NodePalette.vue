<script setup lang="ts">
import type { NodeTemplate, NodeType } from '@/types'

const nodeTemplates: NodeTemplate[] = [
  {
    type: 'trigger',
    label: 'Trigger',
    icon: 'bolt',
    description: 'Start your workflow with a trigger',
    color: 'emerald',
    defaultConfig: { triggerType: 'manual' }
  },
  {
    type: 'action',
    label: 'Action',
    icon: 'play',
    description: 'Execute HTTP, Email, or SMS actions',
    color: 'blue',
    defaultConfig: null
  },
  {
    type: 'logic',
    label: 'Condition',
    icon: 'condition',
    description: 'Branch based on conditions',
    color: 'amber',
    defaultConfig: null
  },
  {
    type: 'delay',
    label: 'Delay',
    icon: 'clock',
    description: 'Wait before continuing',
    color: 'violet',
    defaultConfig: { duration: 1, unit: 'hours' }
  }
]

function onDragStart(event: DragEvent, nodeType: NodeType) {
  if (event.dataTransfer) {
    event.dataTransfer.setData('application/node-type', nodeType)
    event.dataTransfer.effectAllowed = 'move'
  }
}

const colorClasses: Record<string, { bg: string; border: string; text: string; icon: string }> = {
  emerald: {
    bg: 'bg-emerald-50 hover:bg-emerald-100',
    border: 'border-emerald-200 hover:border-emerald-300',
    text: 'text-emerald-700',
    icon: 'from-emerald-400 to-emerald-600'
  },
  blue: {
    bg: 'bg-blue-50 hover:bg-blue-100',
    border: 'border-blue-200 hover:border-blue-300',
    text: 'text-blue-700',
    icon: 'from-blue-400 to-blue-600'
  },
  amber: {
    bg: 'bg-amber-50 hover:bg-amber-100',
    border: 'border-amber-200 hover:border-amber-300',
    text: 'text-amber-700',
    icon: 'from-amber-400 to-amber-600'
  },
  violet: {
    bg: 'bg-violet-50 hover:bg-violet-100',
    border: 'border-violet-200 hover:border-violet-300',
    text: 'text-violet-700',
    icon: 'from-violet-400 to-violet-600'
  }
}
</script>

<template>
  <div class="p-4">
    <h3 class="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
      Drag to Canvas
    </h3>
    
    <div class="space-y-2">
      <div
        v-for="template in nodeTemplates"
        :key="template.type"
        :draggable="true"
        @dragstart="(e) => onDragStart(e, template.type)"
        class="group cursor-grab active:cursor-grabbing rounded-xl border-2 p-3 transition-all duration-200"
        :class="[
          colorClasses[template.color].bg,
          colorClasses[template.color].border
        ]"
      >
        <div class="flex items-center gap-3">
          <div 
            class="w-10 h-10 rounded-lg bg-gradient-to-br flex items-center justify-center shadow-sm group-hover:shadow transition-shadow"
            :class="colorClasses[template.color].icon"
          >
            <!-- Bolt/Trigger Icon -->
            <svg v-if="template.icon === 'bolt'" class="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
            <!-- Play/Action Icon -->
            <svg v-else-if="template.icon === 'play'" class="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <!-- Condition Icon -->
            <svg v-else-if="template.icon === 'condition'" class="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <!-- Clock/Delay Icon -->
            <svg v-else-if="template.icon === 'clock'" class="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          
          <div class="flex-1 min-w-0">
            <div class="font-semibold text-gray-800">{{ template.label }}</div>
            <div class="text-xs text-gray-500 truncate">{{ template.description }}</div>
          </div>
          
          <div class="text-gray-300 group-hover:text-gray-400 transition-colors">
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
            </svg>
          </div>
        </div>
      </div>
    </div>
    
    <!-- Keyboard shortcuts hint -->
    <div class="mt-6 p-3 bg-gray-50 rounded-lg">
      <h4 class="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Shortcuts</h4>
      <div class="space-y-1.5 text-xs text-gray-600">
        <div class="flex justify-between">
          <span>Delete node</span>
          <kbd class="px-1.5 py-0.5 bg-white border border-gray-200 rounded text-[10px] font-mono">⌫</kbd>
        </div>
        <div class="flex justify-between">
          <span>Duplicate</span>
          <kbd class="px-1.5 py-0.5 bg-white border border-gray-200 rounded text-[10px] font-mono">⌘D</kbd>
        </div>
        <div class="flex justify-between">
          <span>Undo</span>
          <kbd class="px-1.5 py-0.5 bg-white border border-gray-200 rounded text-[10px] font-mono">⌘Z</kbd>
        </div>
        <div class="flex justify-between">
          <span>Redo</span>
          <kbd class="px-1.5 py-0.5 bg-white border border-gray-200 rounded text-[10px] font-mono">⌘⇧Z</kbd>
        </div>
      </div>
    </div>
  </div>
</template>

