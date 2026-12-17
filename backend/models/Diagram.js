
const mongoose = require('mongoose')

const diagramSchema = new mongoose.Schema({
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },

  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 140
  },

  description: {
    type: String,
    default: ''
  },

  category: {
    type: String,
    default: 'Uncategorized',
    trim: true,
    maxlength: 60
  },

  collaborators: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],

  folder: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Folder',
    default: null,
    index: true
  },

  nodes: {
    type: [mongoose.Schema.Types.Mixed],
    default: []
  },

  edges: {
    type: [mongoose.Schema.Types.Mixed],
    default: []
  },

  versions: [{
    nodes: [mongoose.Schema.Types.Mixed],
    edges: [mongoose.Schema.Types.Mixed],
    createdAt: {
      type: Date,
      default: Date.now
    }
  }],

  shareToken: {
    type: String,
    default: null
  },

  isShared: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
})

module.exports = mongoose.model('Diagram', diagramSchema)
