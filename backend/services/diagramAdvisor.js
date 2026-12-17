const allowedKinds = new Set(['start', 'end', 'process', 'decision', 'input'])
const allowedActions = new Set(['add_node', 'add_edge', 'rename_node'])

function parseJson(text) {
  const cleaned = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  return JSON.parse(cleaned)
}

function cleanSuggestions(raw, nodes, edges) {
  if (!raw || !Array.isArray(raw.suggestions)) return []
  const nodeIds = new Set(nodes.map(node => String(node.id)))
  const existingPairs = new Set(edges.map(edge => `${edge.source}::${edge.target}`))
  const usedIds = new Set()
  const proposedNodeIds = new Set()

  return raw.suggestions.slice(0, 8).map((item, index) => {
    const id = String(item.id || `suggestion-${index + 1}`).replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 60)
    if (!id || usedIds.has(id)) return null
    usedIds.add(id)

    const action = item.action || {}
    if (!allowedActions.has(action.type)) return null
    let safeAction = null

    if (action.type === 'add_node') {
      const node = action.node || {}
      const connectFrom = String(action.connectFrom || '')
      const nodeId = String(node.id || `ai-step-${index + 1}`).replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 60)
      if (!nodeId || nodeIds.has(nodeId) || proposedNodeIds.has(nodeId) || !nodeIds.has(connectFrom)) return null
      const kind = allowedKinds.has(node.kind) ? node.kind : 'process'
      safeAction = {
        type: 'add_node',
        connectFrom,
        edgeLabel: String(action.edgeLabel || '').slice(0, 40),
        node: { id: nodeId, kind, label: String(node.label || 'Suggested step').slice(0, 120) }
      }
      proposedNodeIds.add(nodeId)
    } else if (action.type === 'add_edge') {
      const source = String(action.source || '')
      const target = String(action.target || '')
      if (!nodeIds.has(source) || !nodeIds.has(target) || source === target || existingPairs.has(`${source}::${target}`)) return null
      safeAction = { type: 'add_edge', source, target, label: String(action.label || '').slice(0, 40) }
      existingPairs.add(`${source}::${target}`)
    } else if (action.type === 'rename_node') {
      const nodeId = String(action.nodeId || '')
      if (!nodeIds.has(nodeId) || !String(action.label || '').trim()) return null
      safeAction = { type: 'rename_node', nodeId, label: String(action.label).slice(0, 120) }
    }

    return {
      id,
      title: String(item.title || 'Potential improvement').slice(0, 100),
      description: String(item.description || '').slice(0, 280),
      priority: ['high', 'medium', 'low'].includes(String(item.priority).toLowerCase()) ? String(item.priority).toLowerCase() : 'medium',
      action: safeAction
    }
  }).filter(Boolean)
}

function buildStructuralSuggestions(nodes, edges) {
  const suggestions = []
  const ids = new Set(nodes.map(node => String(node.id)))
  const outgoing = new Map(nodes.map(node => [String(node.id), 0]))
  const incoming = new Map(nodes.map(node => [String(node.id), 0]))

  edges.forEach(edge => {
    const source = String(edge.source)
    const target = String(edge.target)
    if (outgoing.has(source) && incoming.has(target)) {
      outgoing.set(source, outgoing.get(source) + 1)
      incoming.set(target, incoming.get(target) + 1)
    }
  })

  const hasEnd = nodes.some(node => (node.data?.kind || '').toLowerCase() === 'end')
  const terminalNodes = nodes.filter(node => outgoing.get(String(node.id)) === 0)
  const connectedTerminalNodes = terminalNodes.filter(node => incoming.get(String(node.id)) > 0)

  // A single connected terminal with no explicit End is a safe, actionable structural gap.
  if (!hasEnd && connectedTerminalNodes.length === 1) {
    const terminal = connectedTerminalNodes[0]
    let newId = 'ai-explicit-end'
    let suffix = 1
    while (ids.has(newId)) newId = `ai-explicit-end-${suffix++}`

    suggestions.push({
      id: 'structural-add-end',
      title: 'Add an explicit end point',
      description: `The flow currently stops after “${String(terminal.data?.label || 'the final step').slice(0, 80)}”. Add an End node so readers can see where the process finishes.`,
      priority: 'medium',
      action: {
        type: 'add_node',
        connectFrom: String(terminal.id),
        edgeLabel: '',
        node: { id: newId, kind: 'end', label: 'Process completed' }
      }
    })
  }

  return suggestions
}

async function suggestDiagram({ title, nodes, edges }) {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('AI suggestions are not configured. Add GEMINI_API_KEY to the backend environment.')
  }

  const { GoogleGenAI } = await import('@google/genai')
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
  const compactNodes = nodes.map(node => ({ id: node.id, kind: node.data?.kind || 'process', label: node.data?.label || '' }))
  const compactEdges = edges.map(edge => ({ source: edge.source, target: edge.target, label: edge.label || '' }))
  const prompt = `You are reviewing a real workflow diagram as a careful business-process analyst. Find practical improvements that make the diagram more complete, understandable, and useful. Do not simply praise it. Review the whole structure, not just spelling.

Look specifically for: missing or ambiguous start/end points; process steps that appear to skip an important confirmation; verification/check/review steps that would benefit from an explicit pass/fail decision; decision nodes without clearly represented outcomes; missing alternate or exception paths; disconnected or unreachable steps; vague labels; and a sequence that ends abruptly. Recommend only improvements supported by the labels and structure already present. Do not invent company policies, roles, approvals, systems, or business rules. If the diagram is already complete, return an empty list.

Return up to 5 suggestions, ordered by importance. Prefer concrete changes over generic advice. Every suggestion MUST have one safe action using only the allowed actions below. If a suggestion needs multiple changes, split it into separate suggestions only when each can be applied independently.

Allowed actions:
1) add_node: {"type":"add_node","connectFrom":"existing node id","edgeLabel":"optional","node":{"id":"new-unique-id","kind":"start|end|process|decision|input","label":"short label"}}
2) add_edge: {"type":"add_edge","source":"existing node id","target":"existing node id","label":"optional"}
3) rename_node: {"type":"rename_node","nodeId":"existing node id","label":"clear label"}

For a verification step, a useful improvement may be to add a decision node phrased as a question (for example, “Are the documents valid?”), but do not claim specific outcomes or policy unless supported by the diagram. Use exact existing node IDs for references. Never propose duplicate edges. New node IDs must be unique. Do not use markdown fences.

Return only JSON in this exact shape: {"suggestions":[{"id":"suggestion-1","title":"Short action-oriented title","description":"Explain the specific gap and benefit","priority":"high|medium|low","action":{...}}]}

DIAGRAM TITLE: ${String(title || '').slice(0, 140)}
NODES: ${JSON.stringify(compactNodes)}
EDGES: ${JSON.stringify(compactEdges)}`

  const response = await ai.models.generateContent({
    model: 'gemini-3.5-flash-lite',
    contents: prompt,
    config: { responseMimeType: 'application/json', temperature: 0.35 }
  })

  let parsed
  try {
    parsed = parseJson(response.text)
  } catch {
    throw new Error('The AI review returned an unreadable response. Please try again.')
  }

  const aiSuggestions = cleanSuggestions(parsed, nodes, edges)
  const structuralSuggestions = buildStructuralSuggestions(nodes, edges)
  const combined = [...aiSuggestions]
  const knownActions = new Set(aiSuggestions.map(item => `${item.action?.type}:${item.action?.node?.kind || item.action?.nodeId || item.action?.connectFrom || ''}`))

  structuralSuggestions.forEach(item => {
    const key = `${item.action.type}:${item.action.node.kind}`
    if (!knownActions.has(key)) combined.push(item)
  })

  return combined.slice(0, 5)
}

module.exports = suggestDiagram
