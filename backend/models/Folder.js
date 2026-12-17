const mongoose = require('mongoose')

const folderSchema = new mongoose.Schema({
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 60
  },
  color: {
    type: String,
    enum: ['teal', 'blue', 'violet', 'amber', 'rose', 'slate'],
    default: 'teal'
  }
}, { timestamps: true })

folderSchema.index({ owner: 1, name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } })

module.exports = mongoose.model('Folder', folderSchema)
