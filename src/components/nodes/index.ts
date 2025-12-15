/**
 * Custom Node Components Export
 * 
 * Exports all custom VueFlow node components and the nodeTypes
 * mapping used to register them with VueFlow.
 */

import TriggerNode from './TriggerNode.vue'
import ActionNode from './ActionNode.vue'
import LogicNode from './LogicNode.vue'
import DelayNode from './DelayNode.vue'

/**
 * Node type mapping for VueFlow registration.
 * Maps node type strings to their Vue components.
 */
export const nodeTypes = {
  trigger: TriggerNode,
  action: ActionNode,
  logic: LogicNode,
  delay: DelayNode
}

// Export individual components for direct use
export { TriggerNode, ActionNode, LogicNode, DelayNode }
