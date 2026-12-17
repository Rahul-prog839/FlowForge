const crypto = require('crypto')
const mongoose = require('mongoose')
const Diagram = require('../models/Diagram')
const Folder = require('../models/Folder')
const generateDiagram = require('../services/diagramGenerator')
const { publish } = require('../realtime/hub')

async function createDiagram(req, res) {
  try {
    const {
      title,
      description = '',
      category = 'Uncategorized',
      folder = null,
      nodes = [],
      edges = []
    } = req.body

    if (!title || !Array.isArray(nodes) || !Array.isArray(edges)) {
      return res.status(400).json({ message: 'A title, nodes and edges are required.' })
    }

    if (folder) {
      if (!mongoose.isValidObjectId(folder)) {
        return res.status(400).json({ message: 'Invalid folder ID.' })
      }
      const ownedFolder = await Folder.exists({ _id: folder, owner: req.user._id })
      if (!ownedFolder) return res.status(404).json({ message: 'Folder not found.' })
    }

    const diagram = await Diagram.create({
      owner: req.user._id,
      title,
      description,
      category,
      folder: folder || null,
      nodes,
      edges
    })

    return res.status(201).json({ diagram })
  } catch (error) {
    console.error('Create diagram error:', error.message)
    return res.status(500).json({ message: 'Unable to save this diagram.' })
  }
}

async function listDiagrams(req, res) {
  try {
    const diagrams = await Diagram.find({ $or: [{ owner: req.user._id }, { collaborators: req.user._id }] })
      .select('title description category folder nodes edges updatedAt createdAt isShared')
      .sort({ updatedAt: -1 })
      .lean()

    const totalDiagrams = diagrams.length
    const totalSteps = diagrams.reduce(
      (total, diagram) => total + (diagram.nodes?.length || 0), 0
    )
    const categories = [
      ...new Set(diagrams.map(diagram => diagram.category || 'Uncategorized')
        .filter(category => category !== 'Uncategorized'))
    ]
    const sharedDiagrams = diagrams.filter(diagram => diagram.isShared).length

    return res.json({
      diagrams,
      stats: { totalDiagrams, totalSteps, totalCategories: categories.length, sharedDiagrams }
    })
  } catch (error) {
    console.error('List diagrams error:', error.message)
    return res.status(500).json({ message: 'Unable to load your diagrams.' })
  }
}

async function getSharedDiagram(req, res) {
  try {
    const token = String(req.params.token || '').trim()
    if (!token) return res.status(400).json({ message: 'A sharing token is required.' })

    const diagram = await Diagram.findOne({ shareToken: token, isShared: true })
      .select('title description category nodes edges updatedAt')
      .lean()

    if (!diagram) {
      return res.status(404).json({ message: 'This sharing link is invalid or has been disabled.' })
    }
    return res.json({ diagram })
  } catch (error) {
    console.error('Get shared diagram error:', error.message)
    return res.status(500).json({ message: 'Unable to load this shared diagram.' })
  }
}

async function getDiagram(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid diagram ID.' })
    }
    const diagram = await Diagram.findOne({ _id: req.params.id, $or: [{ owner: req.user._id }, { collaborators: req.user._id }] }).lean()
    if (!diagram) return res.status(404).json({ message: 'Diagram not found.' })
    return res.json({ diagram })
  } catch (error) {
    console.error('Get diagram error:', error.message)
    return res.status(500).json({ message: 'Unable to load this diagram.' })
  }
}

async function getDiagramVersions(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid diagram ID.' })
    }
    const diagram = await Diagram.findOne({ _id: req.params.id, $or: [{ owner: req.user._id }, { collaborators: req.user._id }] })
      .select('versions').lean()
    if (!diagram) return res.status(404).json({ message: 'Diagram not found.' })

    const versions = (diagram.versions || []).map(version => ({
      _id: version._id,
      nodes: version.nodes || [],
      edges: version.edges || [],
      createdAt: version.createdAt
    })).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))

    return res.json({ versions })
  } catch (error) {
    console.error('Get diagram versions error:', error.message)
    return res.status(500).json({ message: 'Unable to load version history.' })
  }
}

async function restoreDiagramVersion(req, res) {
  try {
    const { id, versionId } = req.params
    if (!mongoose.isValidObjectId(id) || !mongoose.isValidObjectId(versionId)) {
      return res.status(400).json({ message: 'Invalid diagram or version ID.' })
    }

    const diagram = await Diagram.findOne({ _id: id, owner: req.user._id })
    if (!diagram) return res.status(404).json({ message: 'Diagram not found.' })

    const version = diagram.versions.id(versionId)
    if (!version) return res.status(404).json({ message: 'Version not found.' })

    const restoredNodes = JSON.parse(JSON.stringify(version.nodes || []))
    const restoredEdges = JSON.parse(JSON.stringify(version.edges || []))

    diagram.versions.push({
      nodes: diagram.nodes,
      edges: diagram.edges,
      createdAt: new Date()
    })
    diagram.nodes = restoredNodes
    diagram.edges = restoredEdges
    await diagram.save()

    return res.json({ message: 'Diagram version restored successfully.', diagram })
  } catch (error) {
    console.error('Restore diagram version error:', error.message)
    return res.status(500).json({ message: 'Unable to restore this version.' })
  }
}

async function updateDiagram(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid diagram ID.' })
    }
    const diagram = await Diagram.findOne({ _id: req.params.id, $or: [{ owner: req.user._id }, { collaborators: req.user._id }] })
    if (!diagram) return res.status(404).json({ message: 'Diagram not found.' })

    diagram.versions.push({
      nodes: diagram.nodes,
      edges: diagram.edges,
      createdAt: new Date()
    })
    diagram.title = req.body.title || diagram.title
    diagram.description = req.body.description ?? diagram.description
    diagram.category = req.body.category ?? diagram.category

    if (req.body.folder !== undefined) {
      if (req.body.folder === null || req.body.folder === '') {
        diagram.folder = null
      } else {
        if (!mongoose.isValidObjectId(req.body.folder)) {
          return res.status(400).json({ message: 'Invalid folder ID.' })
        }
        const ownedFolder = await Folder.exists({
          _id: req.body.folder,
          owner: req.user._id
        })
        if (!ownedFolder) return res.status(404).json({ message: 'Folder not found.' })
        diagram.folder = req.body.folder
      }
    }

    diagram.nodes = req.body.nodes ?? diagram.nodes
    diagram.edges = req.body.edges ?? diagram.edges

    await diagram.save()
    publish([diagram.owner, ...(diagram.collaborators || [])].filter(id => String(id) !== String(req.user._id)), 'diagram.updated', { diagramId: diagram._id, title: diagram.title, nodes: diagram.nodes, edges: diagram.edges, updatedAt: diagram.updatedAt, actor: req.user.name })
    return res.json({ diagram })
  } catch (error) {
    console.error('Update diagram error:', error.message)
    return res.status(500).json({ message: 'Unable to update this diagram.' })
  }
}

async function deleteDiagram(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid diagram ID.' })
    }
    const diagram = await Diagram.findOneAndDelete({ _id: req.params.id, owner: req.user._id })
    if (!diagram) return res.status(404).json({ message: 'Diagram not found.' })
    return res.json({ message: 'Diagram deleted successfully.' })
  } catch (error) {
    console.error('Delete diagram error:', error.message)
    return res.status(500).json({ message: 'Unable to delete this diagram.' })
  }
}

async function generate(req, res) {
  try {
    const prompt = String(req.body.prompt || '').trim()
    const sourceType = req.body.sourceType === 'code' ? 'code' : 'text'
    const language = String(req.body.language || '').trim()

    if (prompt.length < 12 || prompt.length > 12000) {
      return res.status(400).json({
        message: 'Please provide input between 12 and 12,000 characters.'
      })
    }
    if (sourceType === 'code' && !['Java', 'Python', 'JavaScript', 'Pseudocode'].includes(language)) {
      return res.status(400).json({ message: 'Select a supported programming language.' })
    }

    const diagram = await generateDiagram(prompt, sourceType, language)
    return res.json({ diagram })
  } catch (error) {
    console.error('Generate diagram error:', error.message)
    return res.status(503).json({
      message: error.message || 'Unable to generate a diagram right now.'
    })
  }
}

async function share(req, res) {
  try {
    const diagram = await Diagram.findOne({ _id: req.params.id, owner: req.user._id })
    if (!diagram) return res.status(404).json({ message: 'Diagram not found.' })

    if (!diagram.shareToken) diagram.shareToken = crypto.randomBytes(32).toString('hex')
    diagram.isShared = true
    await diagram.save()

    const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '')
    return res.json({ isShared: true, shareUrl: `${clientUrl}/shared/${diagram.shareToken}` })
  } catch (error) {
    console.error('Share diagram error:', error.message)
    return res.status(500).json({ message: 'Unable to share this diagram.' })
  }
}

async function unshare(req, res) {
  try {
    const diagram = await Diagram.findOne({ _id: req.params.id, owner: req.user._id })
    if (!diagram) return res.status(404).json({ message: 'Diagram not found.' })

    diagram.isShared = false
    diagram.shareToken = null
    await diagram.save()
    return res.json({ message: 'Public sharing has been disabled.', isShared: false })
  } catch (error) {
    console.error('Unshare diagram error:', error.message)
    return res.status(500).json({ message: 'Unable to disable sharing.' })
  }
}

module.exports = {
  createDiagram,
  listDiagrams,
  getSharedDiagram,
  getDiagram,
  getDiagramVersions,
  restoreDiagramVersion,
  updateDiagram,
  deleteDiagram,
  generate,
  share,
  unshare
}
