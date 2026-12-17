const jwt = require('jsonwebtoken')
const User = require('../models/User')

async function protect(req, res, next) {
  try {
    const authHeader = req.headers.authorization || ''
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Please sign in to continue.' })
    }

    const token = authHeader.slice(7).trim()
    if (!token) {
      return res.status(401).json({ message: 'Please sign in to continue.' })
    }

    const payload = jwt.verify(token, process.env.JWT_SECRET, {
      issuer: 'flowforge-api',
      audience: 'flowforge-client'
    })

    const user = await User.findById(payload.id)
    if (!user) {
      return res.status(401).json({ message: 'Your session is no longer valid. Please sign in again.' })
    }

    req.user = user
    return next()
  } catch {
    return res.status(401).json({ message: 'Your session has expired. Please sign in again.' })
  }
}

module.exports = protect
