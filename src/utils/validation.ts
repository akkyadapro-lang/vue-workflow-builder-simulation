/**
 * Validation Utilities
 * 
 * Centralized validation logic for forms and data integrity.
 * Provides consistent error handling across the application.
 */

import { VALIDATION_PATTERNS, VALIDATION_LIMITS, ERROR_MESSAGES } from './constants'
import type { 
  ActionConfig, 
  TriggerConfig, 
  LogicConfig, 
  DelayConfig 
} from '@/types'

// ============================================================================
// TYPES
// ============================================================================

export interface ValidationResult {
  isValid: boolean
  errors: Record<string, string>
}

// ============================================================================
// BASIC VALIDATORS
// ============================================================================

/**
 * Check if a value is empty (null, undefined, or empty string)
 */
export function isEmpty(value: unknown): boolean {
  if (value === null || value === undefined) return true
  if (typeof value === 'string') return value.trim() === ''
  if (Array.isArray(value)) return value.length === 0
  return false
}

/**
 * Validate an email address
 */
export function isValidEmail(email: string): boolean {
  if (isEmpty(email)) return false
  // Allow template variables like {{user.email}}
  if (email.startsWith('{{')) return true
  return VALIDATION_PATTERNS.email.test(email)
}

/**
 * Validate a URL
 */
export function isValidUrl(url: string): boolean {
  if (isEmpty(url)) return false
  // Allow relative paths and template variables
  if (url.startsWith('/') || url.startsWith('{{')) return true
  try {
    new URL(url)
    return true
  } catch {
    return false
  }
}

/**
 * Validate a phone number
 */
export function isValidPhone(phone: string): boolean {
  if (isEmpty(phone)) return false
  // Allow template variables
  if (phone.startsWith('{{')) return true
  return VALIDATION_PATTERNS.phone.test(phone)
}

/**
 * Validate JSON string
 */
export function isValidJson(jsonString: string): boolean {
  if (isEmpty(jsonString)) return true // Empty is valid (optional)
  try {
    JSON.parse(jsonString)
    return true
  } catch {
    return false
  }
}

// ============================================================================
// NODE VALIDATION
// ============================================================================

/**
 * Validate node label
 */
export function validateLabel(label: string): string | null {
  if (isEmpty(label)) {
    return ERROR_MESSAGES.REQUIRED_FIELD
  }
  if (label.length < VALIDATION_LIMITS.labelMinLength) {
    return `Label must be at least ${VALIDATION_LIMITS.labelMinLength} character`
  }
  if (label.length > VALIDATION_LIMITS.labelMaxLength) {
    return `Label must be at most ${VALIDATION_LIMITS.labelMaxLength} characters`
  }
  return null
}

/**
 * Validate trigger node configuration
 */
export function validateTriggerConfig(config: TriggerConfig): ValidationResult {
  const errors: Record<string, string> = {}
  
  if (!config.triggerType) {
    errors.triggerType = 'Trigger type is required'
  }
  
  if (config.triggerType === 'webhook') {
    if (isEmpty(config.webhookUrl)) {
      errors.webhookUrl = 'Webhook URL is required'
    }
  }
  
  return {
    isValid: Object.keys(errors).length === 0,
    errors
  }
}

/**
 * Validate action node configuration
 */
export function validateActionConfig(config: ActionConfig): ValidationResult {
  const errors: Record<string, string> = {}
  
  if (!config.actionType) {
    errors.actionType = 'Action type is required'
  }
  
  switch (config.actionType) {
    case 'http':
      if (isEmpty(config.url)) {
        errors.url = 'URL is required'
      } else if (!isValidUrl(config.url)) {
        errors.url = ERROR_MESSAGES.INVALID_URL
      }
      if (!config.method) {
        errors.method = 'HTTP method is required'
      }
      if (config.body && !isValidJson(config.body)) {
        errors.body = 'Body must be valid JSON'
      }
      break
      
    case 'email':
      if (isEmpty(config.recipient)) {
        errors.recipient = 'Recipient is required'
      } else if (!isValidEmail(config.recipient)) {
        errors.recipient = ERROR_MESSAGES.INVALID_EMAIL
      }
      if (isEmpty(config.subject)) {
        errors.subject = 'Subject is required'
      }
      break
      
    case 'sms':
      if (isEmpty(config.recipient)) {
        errors.recipient = 'Recipient is required'
      } else if (!isValidPhone(config.recipient)) {
        errors.recipient = ERROR_MESSAGES.INVALID_PHONE
      }
      if (isEmpty(config.message)) {
        errors.message = 'Message is required'
      }
      break
  }
  
  return {
    isValid: Object.keys(errors).length === 0,
    errors
  }
}

/**
 * Validate logic node configuration
 */
export function validateLogicConfig(config: LogicConfig): ValidationResult {
  const errors: Record<string, string> = {}
  
  if (!config.logicType) {
    errors.logicType = 'Logic type is required'
  }
  
  if (config.logicType === 'condition') {
    if (isEmpty(config.field)) {
      errors.field = 'Field is required'
    }
    if (!config.operator) {
      errors.operator = 'Operator is required'
    }
    if (isEmpty(config.value)) {
      errors.value = 'Value is required'
    }
  } else if (config.logicType === 'transform') {
    if (isEmpty(config.inputField)) {
      errors.inputField = 'Input field is required'
    }
    if (isEmpty(config.outputField)) {
      errors.outputField = 'Output field is required'
    }
    if (!config.transformation) {
      errors.transformation = 'Transformation is required'
    }
  }
  
  return {
    isValid: Object.keys(errors).length === 0,
    errors
  }
}

/**
 * Validate delay node configuration
 */
export function validateDelayConfig(config: DelayConfig): ValidationResult {
  const errors: Record<string, string> = {}
  
  if (config.duration === undefined || config.duration === null) {
    errors.duration = 'Duration is required'
  } else if (config.duration < VALIDATION_LIMITS.delayMinDuration) {
    errors.duration = `Duration must be at least ${VALIDATION_LIMITS.delayMinDuration}`
  }
  
  if (!config.unit) {
    errors.unit = 'Time unit is required'
  }
  
  return {
    isValid: Object.keys(errors).length === 0,
    errors
  }
}


