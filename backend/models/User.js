const mongoose = require('mongoose')

const firebaseIdentitySchema = new mongoose.Schema({
  uid: { type: String, required: true },
  provider: { type: String, enum: ['google', 'github'], required: true }
}, { _id: false })

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: false, select: false },
  // Kept for compatibility with existing social users and older records.
  firebaseUid: { type: String, unique: true, sparse: true, select: false },
  // Supports more than one social provider on the same FlowForge account.
  firebaseIdentities: {
    type: [firebaseIdentitySchema],
    default: []
  },
  authProviders: {
    type: [String],
    enum: ['password', 'google', 'github'],
    default: ['password']
  }
}, { timestamps: true })

userSchema.pre('validate', function validateAuthMethod(next) {
  if (!this.password && !this.firebaseUid && (!this.firebaseIdentities || this.firebaseIdentities.length === 0)) {
    return next(new Error('A password or Firebase identity is required.'))
  }
  return next()
})

module.exports = mongoose.model('User', userSchema)
