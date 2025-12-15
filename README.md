# Vue Workflow Builder

A modern, visual workflow automation builder built with Vue 3, featuring drag-and-drop node-based editing, real-time workflow simulation, and intelligent undo/redo functionality.

![Vue](https://img.shields.io/badge/Vue-3.4-4FC08D?logo=vue.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5.3-3178C6?logo=typescript)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-06B6D4?logo=tailwindcss)
![Vite](https://img.shields.io/badge/Vite-5.0-646CFF?logo=vite)

---

## 📋 Table of Contents

- [Description](#-description)
- [How to Run](#-how-to-run)
- [High-Level Design (HLD)](#-high-level-design-hld)
- [Undo/Redo/Duplicate System](#-undoredoduplicate-system)
- [Graph Traversal & Execution](#-graph-traversal--execution)

---

## 📖 Description

Vue Workflow Builder is a frontend-only workflow automation tool that allows users to visually design, configure, and simulate complex workflows. Users can create automation pipelines by connecting different types of nodes:

### Node Types

| Node Type | Description | Use Cases |
|-----------|-------------|-----------|
| **Trigger** | Entry point that starts the workflow | Manual triggers, Webhooks |
| **Action** | Performs operations | HTTP requests, Send Email, Send SMS |
| **Logic** | Conditional branching | If/Else conditions, Data transformations |
| **Delay** | Pauses execution | Wait timers (seconds to days) |

### Key Features

- **Visual Drag & Drop Editor** - Intuitive canvas-based workflow design
- **Real-time Simulation** - Execute workflows with mock responses to test logic
- **Conditional Branching** - True/False paths with automatic branch skipping
- **Smart Undo/Redo** - Memory-efficient patch-based history system
- **Auto-save** - Automatic localStorage persistence with debouncing
- **Import/Export** - JSON-based workflow portability
- **Keyboard Shortcuts** - Ctrl+Z (Undo), Ctrl+Shift+Z (Redo), Ctrl+D (Duplicate)

---

## 🚀 How to Run

### Prerequisites

- **Node.js** >= 18.x
- **npm** >= 9.x

### Installation

```bash
# Install dependencies
npm install

# Start development server
npm run dev
```

The application will be available at `http://localhost:5173`

### Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server with HMR |
| `npm run build` | Type-check and build for production |
| `npm run preview` | Preview production build locally |
| `npm run test` | Run unit tests with Vitest |
| `npm run lint` | Lint and fix code issues |

### Project Structure

```
src/
├── components/          # Vue components
│   ├── nodes/           # Custom node components (Trigger, Action, Logic, Delay)
│   ├── ConfigPanel.vue  # Node configuration sidebar
│   ├── ExecutionPanel.vue # Workflow simulation panel
│   ├── NodePalette.vue  # Draggable node templates
│   ├── Toolbar.vue      # Top toolbar with actions
│   └── WorkflowCanvas.vue # Main VueFlow canvas
├── stores/              # Pinia state management
│   ├── workflow.ts      # Node/edge CRUD, graph algorithms
│   ├── history.ts       # Patch-based undo/redo
│   └── execution.ts     # Workflow simulation engine
├── types/               # TypeScript definitions
└── utils/               # Constants, validation helpers
```

### 📂 Sample Workflow

A pre-built sample workflow is included in the `public/workflows/` folder for testing and reference:

**File:** `public/workflows/new-lead-workflow-with-mocks.json`

This workflow demonstrates a **New Lead Automation** scenario:

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│  Webhook        │────▶│  Send Welcome   │────▶│  Wait 1 Hour    │
│  Trigger        │     │  Email          │     │  (Delay)        │
└─────────────────┘     └─────────────────┘     └─────────────────┘
                                                        │
                                                        ▼
                        ┌─────────────────┐     ┌─────────────────┐
                        │  Check CRM      │◀────│  Add Lead to    │
                        │  Response       │     │  CRM (HTTP)     │
                        └────────┬────────┘     └─────────────────┘
                                 │
                    ┌────────────┴────────────┐
                    │                         │
                    ▼ (True)                  ▼ (False)
           ┌─────────────────┐       ┌─────────────────┐
           │  Send Success   │       │  Alert Support  │
           │  SMS            │       │  Team           │
           └─────────────────┘       └─────────────────┘
```

**Features Demonstrated:**
- **Webhook Trigger** with mock payload data (lead info: name, email, phone)
- **Email Action** with template variables (`{{trigger.email}}`, `{{trigger.name}}`)
- **Delay Node** (1 hour wait, simulated)
- **HTTP Action** (POST to CRM API with mock 200 response)
- **Conditional Logic** (if/else branching based on CRM response)
- **SMS Actions** on both success and failure branches

**To Import:**
1. Click **Import** in the toolbar
2. Upload or paste the contents of `new-lead-workflow-with-mocks.json`
3. Click **Run Preview** → **Start** to simulate the workflow

---

## 🏗 High-Level Design (HLD)

### System Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                              Vue Application                             │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  ┌──────────────────────────────────────────────────────────────────┐   │
│  │                        UI Layer (Vue Components)                  │   │
│  │  ┌─────────────┐  ┌──────────────────┐  ┌────────────────────┐   │   │
│  │  │   Toolbar   │  │  WorkflowCanvas  │  │  ConfigPanel/      │   │   │
│  │  │  (Actions)  │  │   (VueFlow)      │  │  ExecutionPanel    │   │   │
│  │  └─────────────┘  └──────────────────┘  └────────────────────┘   │   │
│  │                              │                                    │   │
│  │                              ▼                                    │   │
│  │  ┌────────────┐  ┌────────────┐  ┌────────────┐  ┌────────────┐  │   │
│  │  │ TriggerNode│  │ ActionNode │  │ LogicNode  │  │ DelayNode  │  │   │
│  │  └────────────┘  └────────────┘  └────────────┘  └────────────┘  │   │
│  └──────────────────────────────────────────────────────────────────┘   │
│                                    │                                     │
│                                    ▼                                     │
│  ┌──────────────────────────────────────────────────────────────────┐   │
│  │                     State Layer (Pinia Stores)                    │   │
│  │                                                                   │   │
│  │  ┌─────────────────────┐  ┌─────────────────┐  ┌───────────────┐ │   │
│  │  │   Workflow Store    │  │  History Store  │  │ Execution     │ │   │
│  │  │   ───────────────   │  │  ─────────────  │  │ Store         │ │   │
│  │  │ • Nodes & Edges     │  │ • Undo Stack    │  │ ───────────── │ │   │
│  │  │ • Graph Algorithms  │◀─│ • Redo Stack    │  │ • Run/Pause   │ │   │
│  │  │ • DAG Validation    │  │ • Immer Patches │  │ • Node States │ │   │
│  │  │ • Topological Sort  │  │ • Base State    │  │ • Branching   │ │   │
│  │  └─────────────────────┘  └─────────────────┘  └───────────────┘ │   │
│  └──────────────────────────────────────────────────────────────────┘   │
│                                    │                                     │
│                                    ▼                                     │
│  ┌──────────────────────────────────────────────────────────────────┐   │
│  │                       Persistence Layer                           │   │
│  │              localStorage (Auto-save with Debouncing)             │   │
│  └──────────────────────────────────────────────────────────────────┘   │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

### Technology Stack

| Layer | Technology | Purpose |
|-------|------------|---------|
| **UI Framework** | Vue 3 (Composition API) | Reactive UI components |
| **Canvas Rendering** | @vue-flow/core | Node-based graph editor |
| **State Management** | Pinia | Centralized reactive stores |
| **History Management** | Immer | Immutable updates with patches |
| **Styling** | Tailwind CSS | Utility-first CSS |
| **Build Tool** | Vite | Fast HMR & optimized builds |
| **Type Safety** | TypeScript | Static type checking |
| **Testing** | Vitest | Unit testing framework |

### Data Flow

1. **User Interaction** → UI components capture drag/drop, clicks, form inputs
2. **Store Actions** → Components dispatch actions to Pinia stores
3. **State Updates** → Stores update state using Immer for immutability
4. **History Recording** → Changes generate patches recorded in history store
5. **Reactive Updates** → Vue's reactivity propagates changes to UI
6. **Auto-persistence** → Debounced watchers save to localStorage

---

## ↩️ Undo/Redo/Duplicate System

### Overview

The undo/redo system uses **Immer's patch-based approach** instead of traditional full-state snapshots, achieving ~95% memory reduction for typical workflows.

### Libraries Used

| Library | Version | Purpose |
|---------|---------|---------|
| **Immer** | ^10.0.3 | Immutable state updates with structural sharing |
| **Pinia** | ^2.1.7 | State management for Vue 3 |

### How It Works

#### Traditional Approach (Memory-Intensive)

```
Action 1: [Full State Snapshot ~50KB]
Action 2: [Full State Snapshot ~50KB]
Action 3: [Full State Snapshot ~50KB]
...
100 Actions = ~5MB memory usage
```

#### Patch-Based Approach (Memory-Efficient)

```
Base State: [Initial Snapshot ~50KB] (stored once)
Action 1: [Patch ~100 bytes] + [Inverse Patch ~100 bytes]
Action 2: [Patch ~100 bytes] + [Inverse Patch ~100 bytes]
Action 3: [Patch ~100 bytes] + [Inverse Patch ~100 bytes]
...
100 Actions = ~70KB total (Base + Patches)
```

### Implementation Details

#### 1. Enabling Immer Patches

```typescript
// history.ts
import { enablePatches, applyPatches, type Patch } from 'immer'

// Enable Immer's patch functionality (called once at startup)
enablePatches()
```

#### 2. Recording Changes with `produceWithPatches`

When any modification occurs (add node, update config, delete edge), Immer generates both forward and inverse patches in a single operation:

```typescript
// workflow.ts - Example: Adding a Node
function addNode(nodeType: NodeType, position: { x: number; y: number }) {
  const prevState = { nodes: nodes.value, edges: edges.value }

  // produceWithPatches returns [newState, patches, inversePatches]
  const [nextState, patches, inversePatches] = produceWithPatches(prevState, draft => {
    draft.nodes.push(newNode)
  })
  
  nodes.value = nextState.nodes
  
  // Pass patches directly to history store (no recalculation!)
  recordPatches(patches, inversePatches, 'Add node')
}
```

#### 3. Patch Structure

A patch is a minimal description of a change:

```typescript
// Example: Adding a node generates this patch
{
  op: "add",
  path: ["nodes", 5],  // Add at index 5
  value: { id: "xyz", type: "action", ... }
}

// Inverse patch for undo
{
  op: "remove",
  path: ["nodes", 5]
}
```

#### 4. History Store Architecture

```typescript
interface HistoryPatchEntry {
  patches: Patch[]           // Forward patches (for redo)
  inversePatches: Patch[]    // Backward patches (for undo)
  timestamp: number
  description?: string       // Human-readable action name
}

// State structure
const baseState = ref<{ nodes: [], edges: [] }>({})  // Stored once
const undoStack = ref<HistoryPatchEntry[]>([])       // Limited to 100 entries
const redoStack = ref<HistoryPatchEntry[]>([])
```

#### 5. Undo Operation

```typescript
function undo() {
  if (!canUndo.value) return null

  // 1. Pop from undo stack
  const entry = undoStack.value[undoStack.value.length - 1]
  undoStack.value = undoStack.value.slice(0, -1)
  
  // 2. Push to redo stack (for potential redo)
  redoStack.value = [entry, ...redoStack.value]

  // 3. Reconstruct current state by applying all patches to base
  const currentState = reconstructState()
  
  // 4. Apply INVERSE patches to get previous state
  const previousState = applyPatches(currentState, entry.inversePatches)

  return previousState
}
```

#### 6. State Reconstruction

To get the current state at any point, we apply all patches sequentially:

```typescript
function reconstructState(): { nodes: [], edges: [] } {
  let state = deepClone(baseState.value)
  
  // Apply each patch in order
  for (const entry of undoStack.value) {
    state = applyPatches(state, entry.patches)
  }
  
  return state
}
```

### Duplicate Implementation

Node duplication reuses the `addNode` function, automatically recording history:

```typescript
function duplicateNode(nodeId: string): WorkflowNode | null {
  const node = getNodeById(nodeId)
  if (!node) return null

  // Create new node with offset position
  return addNode(
    node.data.nodeType,
    { x: node.position.x + 50, y: node.position.y + 50 },
    { ...node.data }  // Copy all configuration
  )
}
```

### Key Optimizations

1. **Single Patch Computation** - Patches computed once in workflow store, not recalculated
2. **Structural Sharing** - Immer reuses unchanged object references
3. **Bounded History** - Maximum 100 entries with `slice(-MAX_HISTORY_SIZE)`
4. **Prevent Recording During Undo** - `isApplyingPatches` flag prevents recursive history

---

## 🔀 Graph Traversal & Execution

### Overview

The workflow is represented as a **Directed Acyclic Graph (DAG)** where:
- **Nodes** = Workflow steps (Trigger, Action, Logic, Delay)
- **Edges** = Connections defining execution flow

### Key Algorithms

#### 1. Cycle Detection (DFS)

Before adding any edge, we verify it won't create a cycle using **Depth-First Search with recursion tracking**:

```typescript
function wouldCreateCycle(source: string, target: string): boolean {
  // Build adjacency list from existing edges
  const adjacency: Record<string, string[]> = {}
  for (const edge of edges.value) {
    adjacency[edge.source] = adjacency[edge.source] || []
    adjacency[edge.source].push(edge.target)
  }

  // Temporarily add the proposed edge
  adjacency[source] = adjacency[source] || []
  adjacency[source].push(target)

  // DFS with recursion stack for cycle detection
  const visited = new Set<string>()
  const recursionStack = new Set<string>()  // Tracks current DFS path

  function dfs(node: string): boolean {
    visited.add(node)
    recursionStack.add(node)  // Add to current path

    for (const neighbor of adjacency[node] || []) {
      if (!visited.has(neighbor)) {
        if (dfs(neighbor)) return true  // Cycle found in subtree
      } else if (recursionStack.has(neighbor)) {
        return true  // Back edge found = CYCLE!
      }
    }

    recursionStack.delete(node)  // Remove from current path (backtrack)
    return false
  }

  // Check from all nodes (handles disconnected components)
  for (const node of nodes.value) {
    if (!visited.has(node.id) && dfs(node.id)) {
      return true
    }
  }

  return false
}
```

**Why Two Sets?**
- `visited` - Prevents revisiting nodes (efficiency)
- `recursionStack` - Tracks the current DFS path to detect back edges

**Time Complexity:** O(V + E) where V = nodes, E = edges

#### 2. Topological Sort (Kahn's Algorithm)

Determines the correct **execution order** where each node runs only after its dependencies:

```typescript
function getTopologicalOrder(): string[] {
  // Step 1: Calculate in-degree for each node
  const inDegree: Record<string, number> = {}
  const adjacency: Record<string, string[]> = {}

  for (const node of nodes.value) {
    inDegree[node.id] = 0
    adjacency[node.id] = []
  }

  for (const edge of edges.value) {
    adjacency[edge.source].push(edge.target)
    inDegree[edge.target]++
  }

  // Step 2: Start with nodes having no incoming edges (triggers)
  const queue: string[] = []
  for (const nodeId in inDegree) {
    if (inDegree[nodeId] === 0) {
      queue.push(nodeId)
    }
  }

  // Step 3: Process queue, reducing in-degrees
  const order: string[] = []
  while (queue.length > 0) {
    const current = queue.shift()!
    order.push(current)

    for (const neighbor of adjacency[current]) {
      inDegree[neighbor]--
      if (inDegree[neighbor] === 0) {
        queue.push(neighbor)  // All dependencies satisfied
      }
    }
  }

  return order
}
```

**Example:**

```
Trigger → Action → Logic → Delay
              ↓
           Action2

In-degrees: Trigger=0, Action=1, Action2=1, Logic=1, Delay=1
Order: [Trigger, Action, Action2, Logic, Delay]
```

**Time Complexity:** O(V + E)

#### 3. Conditional Branching (BFS for Descendants)

When a Logic node evaluates a condition, we skip nodes on the non-taken branch:

```typescript
function handleConditionBranching(conditionNodeId: string, result: boolean) {
  // Find outgoing edges from condition node
  const outgoingEdges = workflowStore.edges.filter(e => e.source === conditionNodeId)
  
  // Identify branches by handle ID
  const trueBranch = outgoingEdges.find(e => e.sourceHandle === 'true')
  const falseBranch = outgoingEdges.find(e => e.sourceHandle === 'false')
  
  // Determine which branch to skip
  const branchToSkip = result ? falseBranch : trueBranch
  
  if (branchToSkip) {
    // Find ALL descendants of the skipped branch using BFS
    const nodesToSkip = getAllDescendants(branchToSkip.target, edges)
    
    for (const nodeId of nodesToSkip) {
      skippedNodes.value.add(nodeId)
    }
  }
}

// BFS to find all descendants
function getAllDescendants(startNodeId: string, edges: WorkflowEdge[]): string[] {
  const descendants: string[] = [startNodeId]
  const visited = new Set<string>([startNodeId])
  const queue = [startNodeId]
  
  while (queue.length > 0) {
    const current = queue.shift()!
    const outgoing = edges.filter(e => e.source === current)
    
    for (const edge of outgoing) {
      if (!visited.has(edge.target)) {
        visited.add(edge.target)
        descendants.push(edge.target)
        queue.push(edge.target)
      }
    }
  }
  
  return descendants
}
```

**Example Flow:**

```
Trigger → Condition ─True→ SendEmail → Delay
                    ─False→ SendSMS → LogError

If condition = TRUE:
- Execute: Trigger, Condition, SendEmail, Delay
- Skip: SendSMS, LogError (marked with 'skipped' status)
```

#### 4. Execution Engine Flow

```typescript
async function runNext() {
  // Check if execution is complete
  if (currentStepIndex.value >= executionQueue.value.length) {
    status.value = 'completed'
    return
  }

  const nodeId = executionQueue.value[currentStepIndex.value]
  
  // Handle skipped nodes (wrong branch)
  if (skippedNodes.value.has(nodeId)) {
    setNodeStatus(nodeId, 'skipped')
    currentStepIndex.value++
    setTimeout(() => runNext(), 200)  // Quick transition
    return
  }
  
  // Execute the node
  currentNodeId.value = nodeId
  await executeNode(nodeId)
  currentStepIndex.value++
  
  // Continue to next node
  if (status.value === 'running' && !isPaused.value) {
    setTimeout(() => runNext(), 800)  // Pause between nodes for visualization
  }
}
```

### Visual Execution Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                      Execution Pipeline                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  1. START                                                        │
│     │                                                            │
│     ▼                                                            │
│  2. GET TOPOLOGICAL ORDER (Kahn's Algorithm)                     │
│     │  [Trigger, Action, Logic, Delay, ...]                      │
│     ▼                                                            │
│  3. INITIALIZE ALL NODES AS 'pending'                            │
│     │                                                            │
│     ▼                                                            │
│  ┌──────────────────────────────────────┐                        │
│  │         EXECUTION LOOP               │                        │
│  │  ┌─────────────────────────────┐     │                        │
│  │  │ Get next node from queue    │     │                        │
│  │  └──────────────┬──────────────┘     │                        │
│  │                 │                     │                        │
│  │                 ▼                     │                        │
│  │  ┌─────────────────────────────┐     │                        │
│  │  │ Is node in skippedNodes?    │     │                        │
│  │  └──────────────┬──────────────┘     │                        │
│  │         Yes     │     No             │                        │
│  │          │      │      │             │                        │
│  │          ▼      │      ▼             │                        │
│  │    Mark as      │   Execute node     │                        │
│  │    'skipped'    │   with mock data   │                        │
│  │          │      │      │             │                        │
│  │          │      │      ▼             │                        │
│  │          │      │   If Logic node:   │                        │
│  │          │      │   → Evaluate       │                        │
│  │          │      │   → Mark opposite  │                        │
│  │          │      │     branch as      │                        │
│  │          │      │     skipped (BFS)  │                        │
│  │          │      │      │             │                        │
│  │          └──────┴──────┘             │                        │
│  │                 │                     │                        │
│  │                 ▼                     │                        │
│  │        Increment step index          │                        │
│  │                 │                     │                        │
│  │                 ▼                     │                        │
│  │        More nodes to execute?        │                        │
│  │         Yes     │     No             │                        │
│  │          │      │      │             │                        │
│  │          └──────┘      │             │                        │
│  │                        │             │                        │
│  └────────────────────────┼─────────────┘                        │
│                           │                                       │
│                           ▼                                       │
│  4. COMPLETE - Mark workflow as 'completed'                      │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Template Variable Resolution

During execution, the system supports template variables like `{{trigger.email}}`:

```typescript
function resolveTemplate(template: string): string {
  return template.replace(/\{\{([^}]+)\}\}/g, (match, path) => {
    // Navigate execution context using dot notation
    // e.g., "trigger.payload.email" → executionContext.trigger.payload.email
    const value = getValueFromPath(path.trim())
    return value !== undefined ? String(value) : match
  })
}
```
