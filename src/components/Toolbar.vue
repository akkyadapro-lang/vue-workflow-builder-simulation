<script setup lang="ts">
import { ref } from 'vue'
import { useWorkflowStore, useHistoryStore } from '@/stores'

const workflowStore = useWorkflowStore()
const historyStore = useHistoryStore()

const showImportModal = ref(false)
const importJson = ref('')
const importError = ref('')

function undo() {
  const state = historyStore.undo()
  if (state) {
    workflowStore.setNodes(state.nodes)
    workflowStore.setEdges(state.edges)
  }
}

function redo() {
  const state = historyStore.redo()
  if (state) {
    workflowStore.setNodes(state.nodes)
    workflowStore.setEdges(state.edges)
  }
}

function handleExport() {
  const json = workflowStore.exportWorkflow()
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${workflowStore.name.replace(/\s+/g, '-').toLowerCase()}.json`
  a.click()
  URL.revokeObjectURL(url)
}

function handleImport() {
  importError.value = ''
  try {
    const success = workflowStore.importWorkflow(importJson.value)
    if (success) {
      showImportModal.value = false
      importJson.value = ''
    } else {
      importError.value = 'Failed to import workflow'
    }
  } catch (e) {
    importError.value = 'Invalid JSON format'
  }
}

function handleFileUpload(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return

  const reader = new FileReader()
  reader.onload = (e) => {
    importJson.value = e.target?.result as string
  }
  reader.readAsText(file)
}

function handleClear() {
  if (confirm('Are you sure you want to clear the workflow? This cannot be undone.')) {
    workflowStore.clearWorkflow()
  }
}
</script>

<template>
  <div class="flex items-center justify-between px-4 py-2.5 bg-white border-b border-gray-100">
    <!-- Left: History Controls -->
    <div class="flex items-center gap-1">
      <button
        @click="undo"
        :disabled="!historyStore.canUndo"
        class="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-all disabled:opacity-40 disabled:cursor-not-allowed"
        title="Undo (Ctrl+Z)"
      >
        <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
        </svg>
      </button>
      <button
        @click="redo"
        :disabled="!historyStore.canRedo"
        class="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-all disabled:opacity-40 disabled:cursor-not-allowed"
        title="Redo (Ctrl+Shift+Z)"
      >
        <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 10h-10a8 8 0 00-8 8v2M21 10l-6 6m6-6l-6-6" />
        </svg>
      </button>
    </div>

    <!-- Right: Actions -->
    <div class="flex items-center gap-2">
      <button
        @click="handleClear"
        class="px-3 py-1.5 text-sm text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-all"
      >
        Clear
      </button>
      
      <button
        @click="showImportModal = true"
        class="px-3 py-1.5 text-sm text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-all flex items-center gap-1.5"
      >
        <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
        </svg>
        Import
      </button>
      
      <button
        @click="handleExport"
        class="px-3 py-1.5 text-sm bg-gray-100 text-gray-700 hover:bg-gray-200 rounded-lg transition-all flex items-center gap-1.5"
      >
        <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
        </svg>
        Export
      </button>

      <!-- Stats -->
      <div class="ml-2 px-3 py-1.5 bg-gray-50 rounded-lg text-xs text-gray-500">
        <span class="font-medium text-gray-700">{{ workflowStore.nodeCount }}</span> nodes
        <span class="mx-1.5">·</span>
        <span class="font-medium text-gray-700">{{ workflowStore.edgeCount }}</span> edges
      </div>
    </div>
  </div>

  <!-- Import Modal -->
  <Teleport to="body">
    <div 
      v-if="showImportModal"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in"
      @click.self="showImportModal = false"
    >
      <div class="w-full max-w-lg bg-white rounded-2xl shadow-panel animate-scale-in">
        <div class="flex items-center justify-between p-4 border-b border-gray-100">
          <h2 class="text-lg font-semibold text-gray-800">Import Workflow</h2>
          <button 
            @click="showImportModal = false"
            class="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        
        <div class="p-4 space-y-4">
          <!-- File Upload -->
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-2">Upload JSON File</label>
            <label class="flex items-center justify-center w-full h-24 border-2 border-dashed border-gray-200 rounded-xl cursor-pointer hover:border-primary-300 hover:bg-primary-50/50 transition-all">
              <div class="text-center">
                <svg class="w-8 h-8 mx-auto text-gray-400 mb-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
                <span class="text-sm text-gray-500">Drop file or click to upload</span>
              </div>
              <input type="file" accept=".json" class="hidden" @change="handleFileUpload" />
            </label>
          </div>

          <div class="flex items-center gap-3">
            <div class="flex-1 h-px bg-gray-200" />
            <span class="text-xs text-gray-400 uppercase">or paste JSON</span>
            <div class="flex-1 h-px bg-gray-200" />
          </div>

          <!-- JSON Input -->
          <div>
            <textarea
              v-model="importJson"
              rows="8"
              class="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm font-mono focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all resize-none"
              placeholder='{"id": "...", "name": "...", "nodes": [...], "edges": [...]}'
            />
          </div>

          <p v-if="importError" class="text-sm text-red-500">{{ importError }}</p>
        </div>

        <div class="flex justify-end gap-2 p-4 border-t border-gray-100 bg-gray-50 rounded-b-2xl">
          <button
            @click="showImportModal = false"
            class="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-all"
          >
            Cancel
          </button>
          <button
            @click="handleImport"
            :disabled="!importJson.trim()"
            class="px-4 py-2 text-sm bg-primary-500 text-white font-medium rounded-lg hover:bg-primary-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Import
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

