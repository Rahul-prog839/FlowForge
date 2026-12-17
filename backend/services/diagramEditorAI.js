const allowedKinds = new Set(['start', 'end', 'process', 'decision', 'input'])
const allowedOperations = new Set(['add_node', 'add_edge', 'rename_node', 'delete_node', 'delete_edge', 'move_node', 'change_title'])

function parseJson(value) {
  const cleaned = String(value || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  return JSON.parse(cleaned)
}

function cleanOperations(raw, nodes, edges) {
  if (!raw || !Array.isArray(raw.operations)) return []
  const nodeIds = new Set(nodes.map(node => String(node.id)))
  const edgePairs = new Set(edges.map(edge => `${edge.source}::${edge.target}`))
  const usedIds = new Set()
  const operations = []

  for (const item of raw.operations.slice(0, 8)) {
    const action = item?.action || {}
    if (!allowedOperations.has(action.type)) continue
    let safe = null

    if (action.type === 'add_node') {
      const node = action.node || {}
      const id = String(node.id || `ai-edit-${operations.length + 1}`).replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 60)
      const connectFrom = String(action.connectFrom || '')
      const connectTo = action.connectTo ? String(action.connectTo) : ''
      if (!id || nodeIds.has(id) || usedIds.has(id) || !nodeIds.has(connectFrom) || (connectTo && !nodeIds.has(connectTo))) continue
      const kind = allowedKinds.has(node.kind) ? node.kind : 'process'
      safe = { type: 'add_node', connectFrom, connectTo, edgeLabel: String(action.edgeLabel || '').slice(0, 40), node: { id, kind, label: String(node.label || 'New step').trim().slice(0, 120) } }
      nodeIds.add(id); usedIds.add(id)
    } else if (action.type === 'add_edge') {
      const source = String(action.source || '')
      const target = String(action.target || '')
      if (!nodeIds.has(source) || !nodeIds.has(target) || source === target || edgePairs.has(`${source}::${target}`)) continue
      safe = { type: 'add_edge', source, target, label: String(action.label || '').slice(0, 40) }
      edgePairs.add(`${source}::${target}`)
    } else if (action.type === 'rename_node') {
      const nodeId = String(action.nodeId || '')
      const label = String(action.label || '').trim().slice(0, 120)
      if (!nodeIds.has(nodeId) || !label) continue
      safe = { type: 'rename_node', nodeId, label }
    } else if (action.type === 'delete_node') {
      const nodeId = String(action.nodeId || '')
      if (!nodeIds.has(nodeId) || nodeIds.size <= 1) continue
      nodeIds.delete(nodeId)
      safe = { type: 'delete_node', nodeId }
    } else if (action.type === 'delete_edge') {
      const edgeId = String(action.edgeId || '')
      if (!edges.some(edge => String(edge.id) === edgeId)) continue
      safe = { type: 'delete_edge', edgeId }
    } else if (action.type === 'move_node') {
      const nodeId = String(action.nodeId || '')
      const x = Number(action.x); const y = Number(action.y)
      if (!nodeIds.has(nodeId) || !Number.isFinite(x) || !Number.isFinite(y)) continue
      safe = { type: 'move_node', nodeId, x: Math.max(-5000, Math.min(5000, x)), y: Math.max(-5000, Math.min(5000, y)) }
    } else if (action.type === 'change_title') {
      const value = String(action.title || '').trim().slice(0, 140)
      if (!value) continue
      safe = { type: 'change_title', title: value }
    }

    if (safe) operations.push({ id: String(item.id || `edit-${operations.length + 1}`).replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 60), title: String(item.title || 'Diagram change').slice(0, 100), reason: String(item.reason || '').slice(0, 240), action: safe })
  }
  return operations
}

async function editDiagram({ instruction, title, nodes, edges }) {
  if (!process.env.GEMINI_API_KEY) throw new Error('AI editing is not configured. Add GEMINI_API_KEY to the backend environment.')
  const { GoogleGenAI } = await import('@google/genai')
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
  const compactNodes = nodes.map(node => ({ id: node.id, kind: node.data?.kind || 'process', label: node.data?.label || '', x: Number(node.position?.x || 0), y: Number(node.position?.y || 0) }))
  const compactEdges = edges.map(edge => ({ id: edge.id, source: edge.source, target: edge.target, label: edge.label || '' }))
  const prompt = `You are an expert diagram editor. Convert the user's instruction into a small, precise set of changes to the existing flowchart. Preserve all existing content unless the instruction asks to change or remove it. Never replace the whole graph. Do not invent business policies or steps not implied by the instruction. Use exact existing IDs for references and unique IDs for new nodes. Keep labels concise. For a decision node, create explicit outgoing edges for outcomes when requested. Prefer connecting a new node between existing steps by adding the node from the prior step and then an edge from the new node to the next step. Use the coordinates supplied to place new nodes near their connection.

Allowed operations:
1. add_node: {"type":"add_node","connectFrom":"existing-or-new-node-id","connectTo":"optional-existing-node-id","edgeLabel":"optional","node":{"id":"unique-id","kind":"start|end|process|decision|input","label":"text"}}
2. add_edge: {"type":"add_edge","source":"node-id","target":"node-id","label":"optional"}
3. rename_node: {"type":"rename_node","nodeId":"existing-id","label":"new text"}
4. delete_node: {"type":"delete_node","nodeId":"existing-id"}
5. delete_edge: {"type":"delete_edge","edgeId":"existing-edge-id"}
6. move_node: {"type":"move_node","nodeId":"existing-id","x":100,"y":100}
7. change_title: {"type":"change_title","title":"new diagram title"}

For add_node, connectFrom must be an existing node ID. connectTo, if used, must be an existing node ID. The application will create an edge from connectFrom to the new node and, if connectTo is supplied, from the new node to connectTo. Do not duplicate edges. If the request is ambiguous, return no operations and explain in summary. Return at most 6 operations. Return JSON only in this shape: {"summary":"brief explanation","operations":[{"id":"op-1","title":"Short change","reason":"Why this change is needed","action":{...}}]}

DIAGRAM TITLE: ${String(title || '').slice(0,140)}
USER INSTRUCTION: ${String(instruction || '').slice(0,1000)}
NODES: ${JSON.stringify(compactNodes)}
EDGES: ${JSON.stringify(compactEdges)}`
  const response = await ai.models.generateContent({ model: 'gemini-3.5-flash-lite', contents: prompt, config: { responseMimeType: 'application/json', temperature: 0.2 } })
  let parsed
  try { parsed = parseJson(response.text) } catch { throw new Error('The AI editor returned an unreadable response. Please try again.') }
  return { summary: String(parsed.summary || 'Review the proposed diagram changes before applying them.').slice(0, 300), operations: cleanOperations(parsed, nodes, edges) }
}

module.exports = editDiagram
