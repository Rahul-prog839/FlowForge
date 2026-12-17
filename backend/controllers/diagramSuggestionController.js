const suggestDiagram = require('../services/diagramAdvisor')

async function suggest(req, res) {
  try {
    const title = String(req.body.title || 'Untitled flowchart').slice(0, 140)
    const nodes = Array.isArray(req.body.nodes) ? req.body.nodes.slice(0, 60) : null
    const edges = Array.isArray(req.body.edges) ? req.body.edges.slice(0, 100) : null

    if (!nodes || !edges || nodes.length === 0) {
      return res.status(400).json({ message: 'A diagram with at least one node is required.' })
    }
    const validIds = new Set(nodes.map(node => String(node.id || '')))
    if (validIds.size !== nodes.length || validIds.has('')) {
      return res.status(400).json({ message: 'The diagram contains missing or duplicate node IDs.' })
    }
    const safeEdges = edges.filter(edge => validIds.has(String(edge.source)) && validIds.has(String(edge.target)))
    const suggestions = await suggestDiagram({ title, nodes, edges: safeEdges })
    return res.json({ suggestions })
  } catch (error) {
    console.error('Diagram suggestions error:', error.message)
    return res.status(503).json({ message: error.message || 'Unable to analyse this diagram right now.' })
  }
}

module.exports = { suggest }
