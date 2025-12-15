<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useWorkflowStore } from '@/stores'
import { deepClone } from '@/utils/constants'
import type { 
  TriggerConfig, 
  ActionConfig, 
  LogicConfig, 
  DelayConfig,
  HttpMethod
} from '@/types'

// Show/hide simulation settings
const showSimSettings = ref(false)

// Toast notification state
const showToast = ref(false)
const toastMessage = ref('')
const toastType = ref<'success' | 'error'>('success')
let toastTimeout: ReturnType<typeof setTimeout> | null = null

function showNotification(message: string, type: 'success' | 'error' = 'success') {
  if (toastTimeout) clearTimeout(toastTimeout)
  toastMessage.value = message
  toastType.value = type
  showToast.value = true
  toastTimeout = setTimeout(() => {
    showToast.value = false
  }, 2500)
}

const workflowStore = useWorkflowStore()

const selectedNode = computed(() => workflowStore.selectedNode)

// Local form state
const formData = ref<{
  label: string
  description: string
  config: TriggerConfig | ActionConfig | LogicConfig | DelayConfig | null
}>({
  label: '',
  description: '',
  config: null
})

// Form validation
const errors = ref<Record<string, string>>({})
const isValid = computed(() => Object.keys(errors.value).length === 0)

// Watch for node selection changes
watch(selectedNode, (node) => {
  if (node && node.data) {
    formData.value = {
      label: node.data.label,
      description: node.data.description || '',
      config: node.data.config ? deepClone(node.data.config) : null
    }
    errors.value = {}
  }
}, { immediate: true })

// Initialize default config based on node type
function initializeConfig() {
  if (!selectedNode.value || !selectedNode.value.data) return
  
  const nodeType = selectedNode.value.data.nodeType
  
  if (nodeType === 'trigger' && !formData.value.config) {
    formData.value.config = { triggerType: 'manual' }
  } else if (nodeType === 'action' && !formData.value.config) {
    formData.value.config = { actionType: 'http', method: 'GET', url: '' }
  } else if (nodeType === 'logic' && !formData.value.config) {
    formData.value.config = { logicType: 'condition', field: '', operator: 'equals', value: '' }
  } else if (nodeType === 'delay' && !formData.value.config) {
    formData.value.config = { duration: 1, unit: 'hours' }
  }
}

// Call initializeConfig when config is null
watch(() => formData.value.config, (config) => {
  if (!config && selectedNode.value) {
    initializeConfig()
  }
}, { immediate: true })

// Validate form
function validate() {
  errors.value = {}
  
  if (!formData.value.label.trim()) {
    errors.value.label = 'Label is required'
  }
  
  const config = formData.value.config
  if (!config) return
  
  if ('actionType' in config) {
    if (config.actionType === 'http') {
      if (!config.url) {
        errors.value.url = 'URL is required'
      } else if (!isValidUrl(config.url)) {
        errors.value.url = 'Please enter a valid URL'
      }
    } else if (config.actionType === 'email') {
      if (!config.recipient) {
        errors.value.recipient = 'Recipient is required'
      } else if (!isValidEmail(config.recipient)) {
        errors.value.recipient = 'Please enter a valid email'
      }
      if (!config.subject) {
        errors.value.subject = 'Subject is required'
      }
    } else if (config.actionType === 'sms') {
      if (!config.recipient) {
        errors.value.recipient = 'Recipient is required'
      }
      if (!config.message) {
        errors.value.message = 'Message is required'
      }
    }
  }
  
  if ('logicType' in config && config.logicType === 'condition') {
    if (!config.field) {
      errors.value.field = 'Field is required'
    }
    if (!config.value) {
      errors.value.value = 'Value is required'
    }
  }
}

function isValidUrl(url: string): boolean {
  try {
    new URL(url)
    return true
  } catch {
    return url.startsWith('/') || url.startsWith('{{')
  }
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.startsWith('{{')
}

// Save configuration
function save() {
  validate()
  if (!isValid.value || !selectedNode.value) {
    if (Object.keys(errors.value).length > 0) {
      showNotification('Please fix validation errors', 'error')
    }
    return
  }
  
  workflowStore.updateNodeData(selectedNode.value.id, {
    label: formData.value.label,
    description: formData.value.description,
    config: formData.value.config,
    isConfigured: true
  })
  
  showNotification('Configuration saved successfully!', 'success')
}

// Close panel
function close() {
  workflowStore.selectNode(null)
}

// Action type options
const actionTypes = [
  { value: 'http', label: 'HTTP Request' },
  { value: 'email', label: 'Send Email' },
  { value: 'sms', label: 'Send SMS' }
]

const httpMethods: HttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']

const operators = [
  { value: 'equals', label: 'equals' },
  { value: 'notEquals', label: 'not equals' },
  { value: 'contains', label: 'contains' },
  { value: 'greaterThan', label: 'greater than' },
  { value: 'lessThan', label: 'less than' }
]

const timeUnits = [
  { value: 'seconds', label: 'Seconds' },
  { value: 'minutes', label: 'Minutes' },
  { value: 'hours', label: 'Hours' },
  { value: 'days', label: 'Days' }
]

// Change action type
function changeActionType(actionType: 'http' | 'email' | 'sms') {
  if (actionType === 'http') {
    formData.value.config = { actionType: 'http', method: 'GET', url: '' }
  } else if (actionType === 'email') {
    formData.value.config = { actionType: 'email', recipient: '', subject: '', body: '' }
  } else if (actionType === 'sms') {
    formData.value.config = { actionType: 'sms', recipient: '', message: '' }
  }
}

// Change logic type
function changeLogicType(logicType: 'condition' | 'transform') {
  if (logicType === 'condition') {
    formData.value.config = { logicType: 'condition', field: '', operator: 'equals', value: '' }
  } else {
    formData.value.config = { logicType: 'transform', inputField: '', outputField: '', transformation: 'uppercase' }
  }
}

// Get mock response value helper
function getMockValue(_type: 'trigger' | 'http' | 'email' | 'sms' | 'condition', field: string): any {
  if (!formData.value.config) return undefined
  
  const config = formData.value.config as any
  if (!config.mockResponse) return undefined
  
  return config.mockResponse[field]
}

// Set mock response value helper
function setMockValue(type: 'trigger' | 'http' | 'email' | 'sms' | 'condition', field: string, value: any) {
  if (!formData.value.config) return
  
  const config = formData.value.config as any
  
  // Initialize mockResponse if needed
  if (!config.mockResponse) {
    if (type === 'http') {
      config.mockResponse = { statusCode: 200 }
    } else if (type === 'condition') {
      config.mockResponse = { result: true }
    } else {
      config.mockResponse = {}
    }
  }
  
  config.mockResponse[field] = value
}
</script>

<template>
  <!-- Toast Notification -->
  <Transition
    enter-active-class="transition ease-out duration-300"
    enter-from-class="opacity-0 -translate-y-2"
    enter-to-class="opacity-100 translate-y-0"
    leave-active-class="transition ease-in duration-200"
    leave-from-class="opacity-100 translate-y-0"
    leave-to-class="opacity-0 -translate-y-2"
  >
    <div
      v-if="showToast"
      class="fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-lg shadow-lg"
      :class="toastType === 'success' ? 'bg-emerald-500 text-white' : 'bg-red-500 text-white'"
    >
      <svg v-if="toastType === 'success'" class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
      </svg>
      <svg v-else class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
      <span class="text-sm font-medium">{{ toastMessage }}</span>
    </div>
  </Transition>

  <div v-if="selectedNode" class="h-full flex flex-col bg-white">
    <!-- Header -->
    <div class="flex items-center justify-between p-4 border-b border-gray-100">
      <div>
        <h2 class="font-semibold text-gray-800">Configure Node</h2>
        <p class="text-xs text-gray-500 capitalize">{{ selectedNode.data?.nodeType }}</p>
      </div>
      <button 
        @click="close"
        class="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
      >
        <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>

    <!-- Form -->
    <div class="flex-1 overflow-y-auto p-4 space-y-4">
      <!-- Label -->
      <div>
        <label class="block text-sm font-medium text-gray-700 mb-1">Label</label>
        <input
          v-model="formData.label"
          type="text"
          class="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all bg-white text-gray-900"
          :class="{ 'border-red-300 focus:ring-red-500 focus:border-red-500': errors.label }"
          placeholder="Enter node label"
        />
        <p v-if="errors.label" class="mt-1 text-xs text-red-500">{{ errors.label }}</p>
      </div>

      <!-- Description -->
      <div>
        <label class="block text-sm font-medium text-gray-700 mb-1">Description</label>
        <textarea
          v-model="formData.description"
          rows="2"
          class="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all resize-none bg-white text-gray-900"
          placeholder="Optional description"
        />
      </div>

      <hr class="border-gray-100" />

      <!-- Trigger Config -->
      <template v-if="selectedNode.data?.nodeType === 'trigger' && formData.config && 'triggerType' in formData.config">
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Trigger Type</label>
          <select
            v-model="formData.config.triggerType"
            class="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all bg-white text-gray-700"
          >
            <option value="" disabled>Select trigger type</option>
            <option value="manual">Manual</option>
            <option value="webhook">Webhook</option>
          </select>
        </div>
        
        <template v-if="formData.config.triggerType === 'webhook'">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Webhook URL</label>
            <input
              v-model="formData.config.webhookUrl"
              type="text"
              class="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all font-mono text-xs bg-white text-gray-900"
              placeholder="/api/webhook/..."
            />
          </div>
        </template>
      </template>

      <!-- Action Config -->
      <template v-if="selectedNode.data?.nodeType === 'action' && formData.config && 'actionType' in formData.config">
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Action Type</label>
          <select
            :value="formData.config.actionType"
            @change="changeActionType(($event.target as HTMLSelectElement).value as 'http' | 'email' | 'sms')"
            class="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all bg-white text-gray-700"
          >
            <option value="" disabled>Select action type</option>
            <option v-for="type in actionTypes" :key="type.value" :value="type.value">
              {{ type.label }}
            </option>
          </select>
        </div>

        <!-- HTTP Request -->
        <template v-if="formData.config.actionType === 'http'">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Method</label>
            <select
              v-model="formData.config.method"
              class="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all bg-white text-gray-700"
            >
              <option value="" disabled>Select method</option>
              <option v-for="method in httpMethods" :key="method" :value="method">{{ method }}</option>
            </select>
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">URL</label>
            <input
              v-model="formData.config.url"
              type="text"
              class="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all font-mono text-xs bg-white text-gray-900"
              :class="{ 'border-red-300': errors.url }"
              placeholder="https://api.example.com/endpoint"
            />
            <p v-if="errors.url" class="mt-1 text-xs text-red-500">{{ errors.url }}</p>
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Body (JSON)</label>
            <textarea
              v-model="formData.config.body"
              rows="4"
              class="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all font-mono text-xs resize-none bg-white text-gray-900"
              placeholder='{"key": "value"}'
            />
          </div>
        </template>

        <!-- Email -->
        <template v-if="formData.config.actionType === 'email'">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Recipient</label>
            <input
              v-model="formData.config.recipient"
              type="email"
              class="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all bg-white text-gray-900"
              :class="{ 'border-red-300': errors.recipient }"
              placeholder="user@example.com"
            />
            <p v-if="errors.recipient" class="mt-1 text-xs text-red-500">{{ errors.recipient }}</p>
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Subject</label>
            <input
              v-model="formData.config.subject"
              type="text"
              class="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all bg-white text-gray-900"
              :class="{ 'border-red-300': errors.subject }"
              placeholder="Email subject"
            />
            <p v-if="errors.subject" class="mt-1 text-xs text-red-500">{{ errors.subject }}</p>
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Body</label>
            <textarea
              v-model="formData.config.body"
              rows="4"
              class="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all resize-none bg-white text-gray-900"
              placeholder="Email body content..."
            />
          </div>
        </template>

        <!-- SMS -->
        <template v-if="formData.config.actionType === 'sms'">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Recipient</label>
            <input
              v-model="formData.config.recipient"
              type="tel"
              class="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all bg-white text-gray-900"
              :class="{ 'border-red-300': errors.recipient }"
              placeholder="+1234567890"
            />
            <p v-if="errors.recipient" class="mt-1 text-xs text-red-500">{{ errors.recipient }}</p>
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Message</label>
            <textarea
              v-model="formData.config.message"
              rows="3"
              class="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all resize-none bg-white text-gray-900"
              :class="{ 'border-red-300': errors.message }"
              placeholder="SMS message..."
            />
            <p v-if="errors.message" class="mt-1 text-xs text-red-500">{{ errors.message }}</p>
          </div>
        </template>
      </template>

      <!-- Logic Config -->
      <template v-if="selectedNode.data?.nodeType === 'logic' && formData.config && 'logicType' in formData.config">
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Logic Type</label>
          <select
            :value="formData.config.logicType"
            @change="changeLogicType(($event.target as HTMLSelectElement).value as 'condition' | 'transform')"
            class="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all bg-white text-gray-700"
          >
            <option value="" disabled>Select logic type</option>
            <option value="condition">Condition (If/Else)</option>
            <option value="transform">Transform</option>
          </select>
        </div>

        <!-- Condition -->
        <template v-if="formData.config.logicType === 'condition'">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Field</label>
            <input
              v-model="formData.config.field"
              type="text"
              class="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all font-mono text-xs bg-white text-gray-900"
              :class="{ 'border-red-300': errors.field }"
              placeholder="response.status"
            />
            <p v-if="errors.field" class="mt-1 text-xs text-red-500">{{ errors.field }}</p>
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Operator</label>
            <select
              v-model="formData.config.operator"
              class="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all bg-white text-gray-700"
            >
              <option value="" disabled>Select operator</option>
              <option v-for="op in operators" :key="op.value" :value="op.value">{{ op.label }}</option>
            </select>
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Value</label>
            <input
              v-model="formData.config.value"
              type="text"
              class="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all bg-white text-gray-900"
              :class="{ 'border-red-300': errors.value }"
              placeholder="200"
            />
            <p v-if="errors.value" class="mt-1 text-xs text-red-500">{{ errors.value }}</p>
          </div>
        </template>

        <!-- Transform -->
        <template v-if="formData.config.logicType === 'transform'">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Input Field</label>
            <input
              v-model="formData.config.inputField"
              type="text"
              class="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all font-mono text-xs bg-white text-gray-900"
              placeholder="data.name"
            />
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Transformation</label>
            <select
              v-model="formData.config.transformation"
              class="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all bg-white text-gray-700"
            >
              <option value="" disabled>Select transformation</option>
              <option value="uppercase">Uppercase</option>
              <option value="lowercase">Lowercase</option>
              <option value="trim">Trim</option>
              <option value="number">To Number</option>
              <option value="json">Parse JSON</option>
            </select>
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Output Field</label>
            <input
              v-model="formData.config.outputField"
              type="text"
              class="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all font-mono text-xs bg-white text-gray-900"
              placeholder="data.formattedName"
            />
          </div>
        </template>
      </template>

      <!-- Delay Config -->
      <template v-if="selectedNode.data?.nodeType === 'delay' && formData.config && 'duration' in formData.config">
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Duration</label>
            <input
              v-model.number="formData.config.duration"
              type="number"
              min="1"
              class="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all bg-white text-gray-900"
            />
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Unit</label>
            <select
              v-model="formData.config.unit"
              class="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all bg-white text-gray-700"
            >
              <option value="" disabled>Select unit</option>
              <option v-for="unit in timeUnits" :key="unit.value" :value="unit.value">{{ unit.label }}</option>
            </select>
          </div>
        </div>
      </template>

      <!-- Simulation Settings Section -->
      <div v-if="formData.config && selectedNode.data?.nodeType !== 'delay'" class="mt-4">
        <hr class="border-gray-100 mb-4" />
        
        <button
          @click="showSimSettings = !showSimSettings"
          class="w-full flex items-center justify-between px-3 py-2 bg-violet-50 text-violet-700 rounded-lg text-sm font-medium hover:bg-violet-100 transition-colors"
        >
          <span class="flex items-center gap-2">
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
            Simulation Settings
          </span>
          <svg 
            class="w-4 h-4 transition-transform" 
            :class="{ 'rotate-180': showSimSettings }"
            fill="none" viewBox="0 0 24 24" stroke="currentColor"
          >
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        <div v-if="showSimSettings" class="mt-3 p-3 bg-gray-50 rounded-lg space-y-3">
          <p class="text-xs text-gray-500 mb-2">Configure mock responses for simulation preview</p>

          <!-- Trigger Mock Settings -->
          <template v-if="selectedNode.data?.nodeType === 'trigger' && 'triggerType' in formData.config">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Mock Payload (JSON)</label>
              <textarea
                :value="getMockValue('trigger', 'payload')"
                @input="setMockValue('trigger', 'payload', ($event.target as HTMLTextAreaElement).value)"
                rows="3"
                class="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm font-mono text-xs bg-white text-gray-900 resize-none"
                placeholder='{"userId": 123, "email": "test@example.com"}'
              />
            </div>
          </template>

          <!-- HTTP Action Mock Settings -->
          <template v-if="selectedNode.data?.nodeType === 'action' && 'actionType' in formData.config && formData.config.actionType === 'http'">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Mock Status Code</label>
              <select
                :value="getMockValue('http', 'statusCode') || 200"
                @change="setMockValue('http', 'statusCode', Number(($event.target as HTMLSelectElement).value))"
                class="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white text-gray-700"
              >
                <option value="200">200 - OK</option>
                <option value="201">201 - Created</option>
                <option value="400">400 - Bad Request</option>
                <option value="401">401 - Unauthorized</option>
                <option value="404">404 - Not Found</option>
                <option value="500">500 - Server Error</option>
              </select>
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Mock Response Body (JSON)</label>
              <textarea
                :value="getMockValue('http', 'responseBody') || ''"
                @input="setMockValue('http', 'responseBody', ($event.target as HTMLTextAreaElement).value)"
                rows="3"
                class="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm font-mono text-xs bg-white text-gray-900 resize-none"
                placeholder='{"success": true, "data": {...}}'
              />
            </div>
            <div class="flex items-center gap-2">
              <input
                type="checkbox"
                id="httpShouldFail"
                :checked="getMockValue('http', 'shouldFail') || false"
                @change="setMockValue('http', 'shouldFail', ($event.target as HTMLInputElement).checked)"
                class="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
              />
              <label for="httpShouldFail" class="text-sm text-gray-700">Simulate failure</label>
            </div>
            <div v-if="getMockValue('http', 'shouldFail')">
              <label class="block text-sm font-medium text-gray-700 mb-1">Error Message</label>
              <input
                :value="getMockValue('http', 'errorMessage') || ''"
                @input="setMockValue('http', 'errorMessage', ($event.target as HTMLInputElement).value)"
                type="text"
                class="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white text-gray-900"
                placeholder="Connection timeout"
              />
            </div>
          </template>

          <!-- Email Action Mock Settings -->
          <template v-if="selectedNode.data?.nodeType === 'action' && 'actionType' in formData.config && formData.config.actionType === 'email'">
            <div class="flex items-center gap-2">
              <input
                type="checkbox"
                id="emailShouldFail"
                :checked="getMockValue('email', 'shouldFail') || false"
                @change="setMockValue('email', 'shouldFail', ($event.target as HTMLInputElement).checked)"
                class="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
              />
              <label for="emailShouldFail" class="text-sm text-gray-700">Simulate email delivery failure</label>
            </div>
            <div v-if="getMockValue('email', 'shouldFail')">
              <label class="block text-sm font-medium text-gray-700 mb-1">Error Message</label>
              <input
                :value="getMockValue('email', 'errorMessage') || ''"
                @input="setMockValue('email', 'errorMessage', ($event.target as HTMLInputElement).value)"
                type="text"
                class="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white text-gray-900"
                placeholder="Invalid email address"
              />
            </div>
          </template>

          <!-- SMS Action Mock Settings -->
          <template v-if="selectedNode.data?.nodeType === 'action' && 'actionType' in formData.config && formData.config.actionType === 'sms'">
            <div class="flex items-center gap-2">
              <input
                type="checkbox"
                id="smsShouldFail"
                :checked="getMockValue('sms', 'shouldFail') || false"
                @change="setMockValue('sms', 'shouldFail', ($event.target as HTMLInputElement).checked)"
                class="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
              />
              <label for="smsShouldFail" class="text-sm text-gray-700">Simulate SMS delivery failure</label>
            </div>
            <div v-if="getMockValue('sms', 'shouldFail')">
              <label class="block text-sm font-medium text-gray-700 mb-1">Error Message</label>
              <input
                :value="getMockValue('sms', 'errorMessage') || ''"
                @input="setMockValue('sms', 'errorMessage', ($event.target as HTMLInputElement).value)"
                type="text"
                class="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white text-gray-900"
                placeholder="Invalid phone number"
              />
            </div>
          </template>

          <!-- Condition Mock Settings -->
          <template v-if="selectedNode.data?.nodeType === 'logic' && 'logicType' in formData.config && formData.config.logicType === 'condition'">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Condition Result</label>
              <div class="flex gap-4">
                <label class="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="conditionResult"
                    :checked="getMockValue('condition', 'result') === true"
                    @change="setMockValue('condition', 'result', true)"
                    class="text-emerald-600 focus:ring-emerald-500"
                  />
                  <span class="text-sm font-medium text-emerald-700">True</span>
                </label>
                <label class="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="conditionResult"
                    :checked="getMockValue('condition', 'result') === false"
                    @change="setMockValue('condition', 'result', false)"
                    class="text-red-600 focus:ring-red-500"
                  />
                  <span class="text-sm font-medium text-red-700">False</span>
                </label>
                <label class="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="conditionResult"
                    :checked="getMockValue('condition', 'result') === undefined"
                    @change="setMockValue('condition', 'result', undefined)"
                    class="text-gray-600 focus:ring-gray-500"
                  />
                  <span class="text-sm font-medium text-gray-700">Random</span>
                </label>
              </div>
              <p class="text-xs text-gray-500 mt-1">Choose which path the simulation will take</p>
            </div>
          </template>
        </div>
      </div>
    </div>

    <!-- Footer -->
    <div class="p-4 border-t border-gray-100 bg-gray-50">
      <button
        @click="save"
        class="w-full py-2.5 px-4 bg-gradient-to-r from-primary-500 to-primary-600 text-white font-medium rounded-lg hover:from-primary-600 hover:to-primary-700 focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
      >
        Save Configuration
      </button>
    </div>
  </div>

  <!-- Empty state -->
  <div v-else class="h-full flex items-center justify-center p-6">
    <div class="text-center">
      <div class="w-12 h-12 mx-auto mb-3 rounded-xl bg-gray-100 flex items-center justify-center">
        <svg class="w-6 h-6 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      </div>
      <h3 class="text-sm font-medium text-gray-700 mb-1">No Node Selected</h3>
      <p class="text-xs text-gray-500">Click on a node to configure it</p>
    </div>
  </div>
</template>

