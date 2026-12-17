const mongoose = require('mongoose')
const commentSchema = new mongoose.Schema({
  diagram: { type: mongoose.Schema.Types.ObjectId, ref: 'Diagram', required: true, index: true },
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  parentComment: { type: mongoose.Schema.Types.ObjectId, ref: 'Comment', default: null, index: true },
  body: { type: String, required: true, trim: true, maxlength: 2000 },
  mentions: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  resolved: { type: Boolean, default: false }
}, { timestamps: true })
module.exports = mongoose.model('Comment', commentSchema)
