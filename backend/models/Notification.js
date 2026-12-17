const mongoose = require('mongoose')
const notificationSchema = new mongoose.Schema({
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  diagram: { type: mongoose.Schema.Types.ObjectId, ref: 'Diagram', default: null },
  type: { type: String, enum: ['comment', 'mention', 'diagram_update', 'share'], required: true },
  message: { type: String, required: true, maxlength: 240 },
  readAt: { type: Date, default: null }
}, { timestamps: true })
notificationSchema.index({ recipient: 1, createdAt: -1 })
module.exports = mongoose.model('Notification', notificationSchema)
