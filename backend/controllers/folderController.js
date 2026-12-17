const mongoose = require('mongoose')
const Folder = require('../models/Folder')
const Diagram = require('../models/Diagram')

const COLORS = ['teal', 'blue', 'violet', 'amber', 'rose', 'slate']

function validId(id) {
  return mongoose.isValidObjectId(id)
}

async function listFolders(req, res) {
  try {
    const folders = await Folder.find({ owner: req.user._id }).sort({ name: 1 }).lean()
    const counts = await Diagram.aggregate([
      { $match: { owner: new mongoose.Types.ObjectId(req.user._id), folder: { $ne: null } } },
      { $group: { _id: '$folder', count: { $sum: 1 } } }
    ])
    const countById = new Map(counts.map(item => [String(item._id), item.count]))
    return res.json({
      folders: folders.map(folder => ({
        ...folder,
        diagramCount: countById.get(String(folder._id)) || 0
      }))
    })
  } catch (error) {
    console.error('List folders error:', error.message)
    return res.status(500).json({ message: 'Unable to load folders.' })
  }
}

async function createFolder(req, res) {
  try {
    const name = String(req.body.name || '').trim()
    const color = COLORS.includes(req.body.color) ? req.body.color : 'teal'
    if (!name) return res.status(400).json({ message: 'Enter a folder name.' })
    if (name.length > 60) return res.status(400).json({ message: 'Folder names must be 60 characters or fewer.' })

    const duplicate = await Folder.findOne({ owner: req.user._id, name })
      .collation({ locale: 'en', strength: 2 })
    if (duplicate) return res.status(409).json({ message: 'A folder with this name already exists.' })

    const folder = await Folder.create({ owner: req.user._id, name, color })
    return res.status(201).json({ folder: { ...folder.toObject(), diagramCount: 0 } })
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'A folder with this name already exists.' })
    console.error('Create folder error:', error.message)
    return res.status(500).json({ message: 'Unable to create this folder.' })
  }
}

async function updateFolder(req, res) {
  try {
    if (!validId(req.params.id)) return res.status(400).json({ message: 'Invalid folder ID.' })
    const folder = await Folder.findOne({ _id: req.params.id, owner: req.user._id })
    if (!folder) return res.status(404).json({ message: 'Folder not found.' })

    const name = String(req.body.name ?? folder.name).trim()
    const color = req.body.color === undefined ? folder.color : req.body.color
    if (!name) return res.status(400).json({ message: 'Folder name cannot be empty.' })
    if (name.length > 60) return res.status(400).json({ message: 'Folder names must be 60 characters or fewer.' })
    if (!COLORS.includes(color)) return res.status(400).json({ message: 'Choose a valid folder color.' })

    const duplicate = await Folder.findOne({
      owner: req.user._id,
      _id: { $ne: folder._id },
      name
    }).collation({ locale: 'en', strength: 2 })
    if (duplicate) return res.status(409).json({ message: 'A folder with this name already exists.' })

    folder.name = name
    folder.color = color
    await folder.save()
    return res.json({ folder })
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'A folder with this name already exists.' })
    console.error('Update folder error:', error.message)
    return res.status(500).json({ message: 'Unable to update this folder.' })
  }
}

async function deleteFolder(req, res) {
  try {
    if (!validId(req.params.id)) return res.status(400).json({ message: 'Invalid folder ID.' })
    const folder = await Folder.findOneAndDelete({ _id: req.params.id, owner: req.user._id })
    if (!folder) return res.status(404).json({ message: 'Folder not found.' })

    // Keep the diagrams; deleting a folder only removes their folder assignment.
    await Diagram.updateMany(
      { owner: req.user._id, folder: folder._id },
      { $set: { folder: null } }
    )
    return res.json({ message: 'Folder deleted. Its diagrams are still available in All diagrams.' })
  } catch (error) {
    console.error('Delete folder error:', error.message)
    return res.status(500).json({ message: 'Unable to delete this folder.' })
  }
}

module.exports = { listFolders, createFolder, updateFolder, deleteFolder }
