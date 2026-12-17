const editDiagramAI = require('../services/diagramEditorAI')

async function editDiagram(req, res) {
  try {
    const instruction = String(req.body?.instruction || '').trim()
    const title = String(req.body?.title || '').trim().slice(0, 140)
    const nodes = req.body?.nodes
    const edges = req.body?.edges

    if (instruction.length < 5 || instruction.length > 1000) {
      return res.status(400).json({ message: 'Enter an instruction between 5 and 1000 characters.' })
    }
    if (!Array.isArray(nodes) || nodes.length === 0 || nodes.length > 60 || !Array.isArray(edges) || edges.length > 100) {
      return res.status(400).json({ message: 'The diagram must contain 1–60 nodes and no more than 100 connectors.' })
    }
    const ids = new Set()
    for (const node of nodes) {
      if (!node?.id || ids.has(String(node.id))) return res.status(400).json({ message: 'The diagram contains an invalid or duplicate node ID.' })
      ids.add(String(node.id))
    }
    const safeEdges = edges.filter(edge => edge && ids.has(String(edge.source)) && ids.has(String(edge.target)))
    const result = await editDiagramAI({ instruction, title, nodes, edges: safeEdges })
    return res.json(result)
  } catch (error) {
    console.error('AI diagram edit error:', error)
    return res.status(500).json({ message: error.message || 'Unable to prepare AI diagram changes.' })
  }
}

module.exports = { editDiagram }
