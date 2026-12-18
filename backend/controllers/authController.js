
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const crypto = require('crypto')
const nodemailer = require('nodemailer')
const User = require('../models/User')
const { getFirebaseAuth } = require('../config/firebaseAdmin')

// Generate FlowForge JWT
function createToken(userId) {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET must contain at least 32 characters.')
  }

  return jwt.sign(
    { id: userId },
    process.env.JWT_SECRET,
    {
      expiresIn: '7d',
      issuer: 'flowforge-api',
      audience: 'flowforge-client'
    }
  )
}

// Return safe user information
function publicUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    authProviders: user.authProviders || ['password']
  }
}

// Verify Firebase social identity
async function verifySocialToken(idToken) {
  if (!idToken) {
    const error = new Error('Firebase ID token is required.')
    error.status = 400
    throw error
  }

  const decoded = await getFirebaseAuth().verifyIdToken(idToken)

  const email = String(decoded.email || '')
    .trim()
    .toLowerCase()

  const provider = decoded.firebase?.sign_in_provider

  const providerName =
    provider === 'google.com'
      ? 'google'
      : provider === 'github.com'
        ? 'github'
        : null

  if (
    !decoded.uid ||
    !email ||
    decoded.email_verified !== true ||
    !providerName
  ) {
    const error = new Error(
      'A verified Google or GitHub account is required.'
    )
    error.status = 401
    throw error
  }

  return {
    decoded,
    email,
    providerName,
    name: String(
      decoded.name || email.split('@')[0] || 'FlowForge user'
    ).trim()
  }
}

// Register with email and password
async function register(req, res) {
  try {
    const name = String(req.body.name || '').trim()
    const email = String(req.body.email || '')
      .trim()
      .toLowerCase()
    const password = String(req.body.password || '')

    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({
        message: 'Name must be between 2 and 80 characters.'
      })
    }

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      email.length > 254
    ) {
      return res.status(400).json({
        message: 'Enter a valid email address.'
      })
    }

    if (password.length < 8 || password.length > 72) {
      return res.status(400).json({
        message: 'Password must be between 8 and 72 characters.'
      })
    }

    const existingUser = await User.findOne({ email })

    if (existingUser) {
      return res.status(409).json({
        message: 'An account with this email already exists.'
      })
    }

    const passwordHash = await bcrypt.hash(password, 12)

    const user = await User.create({
      name,
      email,
      password: passwordHash,
      authProviders: ['password']
    })

    return res.status(201).json({
      token: createToken(user._id),
      user: publicUser(user)
    })
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: 'An account with this email already exists.'
      })
    }

    console.error('Registration error:', error.message)

    return res.status(500).json({
      message: 'We could not create your account. Please try again.'
    })
  }
}

// Login with email and password
async function login(req, res) {
  try {
    const email = String(req.body.email || '')
      .trim()
      .toLowerCase()

    const password = String(req.body.password || '')

    if (!email || !password) {
      return res.status(400).json({
        message: 'Enter your email and password.'
      })
    }

    const user = await User.findOne({ email }).select('+password')

    if (
      !user ||
      !user.password ||
      !(await bcrypt.compare(password, user.password))
    ) {
      return res.status(401).json({
        message: 'Email or password is incorrect.'
      })
    }

    return res.json({
      token: createToken(user._id),
      user: publicUser(user)
    })
  } catch (error) {
    console.error('Login error:', error.message)

    return res.status(500).json({
      message: 'Unable to sign in right now.'
    })
  }
}

// Login using an already linked Firebase identity
async function firebaseLogin(req, res) {
  try {
    const identity = await verifySocialToken(
      String(req.body.idToken || '')
    )

    const { decoded, email, providerName, name } = identity

    let user = await User.findOne({
      firebaseUid: decoded.uid
    })

    if (!user) {
      const existingUser = await User.findOne({ email })

      if (existingUser) {
        return res.status(409).json({
          code: 'LINK_EXISTING_ACCOUNT',
          message: 'One-time FlowForge account verification is required.'
        })
      }

      user = await User.create({
        name: name.slice(0, 80),
        email,
        firebaseUid: decoded.uid,
        authProviders: [providerName]
      })
    } else {
      if (user.email.toLowerCase() !== email) {
        return res.status(409).json({
          message: 'The provider email does not match this FlowForge account.'
        })
      }

      const providers = new Set(user.authProviders || [])
      providers.add(providerName)

      user.authProviders = [...providers]

      await user.save()
    }

    return res.json({
      token: createToken(user._id),
      user: publicUser(user)
    })
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({
        message: error.message
      })
    }

    if (error.code === 11000) {
      return res.status(409).json({
        message: 'This social account is already connected to another account.'
      })
    }

    console.error('Firebase login error:', error.message)

    return res.status(401).json({
      message: 'Firebase sign-in could not be verified.'
    })
  }
}

// One-time linking of an existing FlowForge password account
async function linkExistingFirebaseAccount(req, res) {
  try {
    const identity = await verifySocialToken(
      String(req.body.idToken || '')
    )

    const { decoded, email, providerName } = identity

    const password = String(req.body.password || '')

    if (!password) {
      return res.status(400).json({
        message: 'Your existing FlowForge password is required.'
      })
    }

    const user = await User.findOne({ email }).select('+password')

    if (!user || !user.password) {
      return res.status(404).json({
        message: 'Existing FlowForge password account not found.'
      })
    }

    const validPassword = await bcrypt.compare(
      password,
      user.password
    )

    if (!validPassword) {
      return res.status(401).json({
        message: 'Your existing FlowForge password is incorrect.'
      })
    }

    // Prevent linking an identity already assigned to another user.
    const identityOwner = await User.findOne({
      firebaseUid: decoded.uid
    })

    if (
      identityOwner &&
      identityOwner._id.toString() !== user._id.toString()
    ) {
      return res.status(409).json({
        message: 'This Firebase identity belongs to another FlowForge account.'
      })
    }

    if (user.firebaseUid && user.firebaseUid !== decoded.uid) {
      return res.status(409).json({
        message: 'This FlowForge account is already linked to another Firebase identity.'
      })
    }

    user.firebaseUid = decoded.uid

    const providers = new Set(user.authProviders || ['password'])

    providers.add('password')
    providers.add(providerName)

    user.authProviders = [...providers]

    await user.save()

    return res.json({
      token: createToken(user._id),
      user: publicUser(user)
    })
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({
        message: error.message
      })
    }

    if (error.code === 11000) {
      return res.status(409).json({
        message: 'This Firebase identity is already linked to another account.'
      })
    }

    console.error('Account linking error:', error.message)

    return res.status(500).json({
      message: 'Unable to link your account. Please try again.'
    })
  }
}

// Get currently authenticated user
async function getCurrentUser(req, res) {
  return res.json({
    user: publicUser(req.user)
  })
}


// Update the signed-in user's display name.
async function updateProfile(req, res) {
  const name = String(req.body.name || '').trim()
  if (name.length < 2 || name.length > 80) {
    return res.status(400).json({ message: 'Name must be between 2 and 80 characters.' })
  }
  try {
    const user = await User.findById(req.user._id)
    if (!user) return res.status(404).json({ message: 'Account not found.' })
    user.name = name
    await user.save()
    return res.json({ user: publicUser(user) })
  } catch (error) {
    console.error('Profile update error:', error.message)
    return res.status(500).json({ message: 'Unable to update your profile.' })
  }
}

// Change password after verifying the current password.
async function changePassword(req, res) {
  const currentPassword = String(req.body.currentPassword || '')
  const newPassword = String(req.body.newPassword || '')
  if (newPassword.length < 8 || newPassword.length > 72) {
    return res.status(400).json({ message: 'New password must be between 8 and 72 characters.' })
  }
  try {
    const user = await User.findById(req.user._id).select('+password')
    if (!user) return res.status(404).json({ message: 'Account not found.' })
    if (!user.password) return res.status(400).json({ message: 'This account does not use a FlowForge password.' })
    if (!currentPassword || !(await bcrypt.compare(currentPassword, user.password))) {
      return res.status(401).json({ message: 'Your current password is incorrect.' })
    }
    user.password = await bcrypt.hash(newPassword, 12)
    await user.save()
    return res.json({ message: 'Password changed successfully.' })
  } catch (error) {
    console.error('Password change error:', error.message)
    return res.status(500).json({ message: 'Unable to change your password.' })
  }
}

// Create the Gmail SMTP transport only when a reset email is requested.
function createMailTransport() {
  const user = process.env.SMTP_USER
  const pass = process.env.SMTP_PASS

  if (!user || !pass) {
    const error = new Error('Password reset email is not configured. Add SMTP_USER and SMTP_PASS to backend/.env.')
    error.status = 503
    throw error
  }

  return nodemailer.createTransport({
    service: 'gmail',
    auth: { user, pass }
  })
}

// Request a password-reset email. The response does not reveal whether an
// account exists, which prevents email-address enumeration.
async function forgotPassword(req, res) {
  const email = String(req.body.email || '').trim().toLowerCase()

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return res.status(400).json({ message: 'Enter a valid email address.' })
  }

  try {
    const user = await User.findOne({ email })

    if (user) {
      const transport = createMailTransport()
      const rawToken = crypto.randomBytes(32).toString('hex')
      const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex')
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000)

      user.resetPasswordToken = hashedToken
      user.resetPasswordExpires = expiresAt
      await user.save()

      const frontendUrl = (process.env.FRONTEND_URL || process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '')
      const resetUrl = `${frontendUrl}/reset-password?token=${rawToken}`

      await transport.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: user.email,
        subject: 'Reset your FlowForge password',
        text: `Hi ${user.name},\n\nWe received a request to reset your FlowForge password. Use this link within 15 minutes:\n${resetUrl}\n\nIf you did not request this, you can ignore this email.\n\nFlowForge`,
        html: `<!doctype html><html><body style="margin:0;padding:32px;background:#f4f7f6;font-family:Arial,sans-serif;color:#172b2a"><div style="max-width:520px;margin:auto;background:#fff;padding:36px;border-radius:16px"><h2 style="margin-top:0">Reset your FlowForge password</h2><p>Hi ${escapeHtml(user.name)},</p><p>We received a request to reset your FlowForge password. Click below to choose a new password. This link expires in 15 minutes.</p><p style="margin:28px 0"><a href="${resetUrl}" style="background:#0f766e;color:#fff;padding:13px 20px;border-radius:8px;text-decoration:none;font-weight:bold">Reset password</a></p><p>If the button does not work, copy this link into your browser:</p><p style="word-break:break-all">${resetUrl}</p><p style="color:#64748b;font-size:13px">If you did not request this, you can safely ignore this email.</p></div></body></html>`
      })
    }

    return res.json({
      message: 'If an account exists for that email, password-reset instructions have been sent.'
    })
  } catch (error) {
    if (error.status === 503) {
      return res.status(503).json({ message: error.message })
    }
    console.error('Forgot-password error:', error.message)
    return res.status(500).json({ message: 'Unable to send reset instructions right now. Please try again.' })
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[character]))
}

// Complete a password reset with a valid, unexpired, single-use token.
async function resetPassword(req, res) {
  const token = String(req.body.token || '')
  const password = String(req.body.password || '')

  if (!/^[a-f0-9]{64}$/i.test(token)) {
    return res.status(400).json({ message: 'This password-reset link is invalid or has expired.' })
  }
  if (password.length < 8 || password.length > 72) {
    return res.status(400).json({ message: 'Password must be between 8 and 72 characters.' })
  }

  try {
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex')
    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: new Date() }
    }).select('+password +resetPasswordToken +resetPasswordExpires')

    if (!user) {
      return res.status(400).json({ message: 'This password-reset link is invalid or has expired.' })
    }

    user.password = await bcrypt.hash(password, 12)
    user.authProviders = [...new Set([...(user.authProviders || []), 'password'])]
    user.resetPasswordToken = undefined
    user.resetPasswordExpires = undefined
    await user.save()

    return res.json({ message: 'Your password has been reset successfully. You can now sign in.' })
  } catch (error) {
    console.error('Reset-password error:', error.message)
    return res.status(500).json({ message: 'Unable to reset your password right now. Please try again.' })
  }
}

// Export all controller functions
module.exports = {
  register,
  login,
  firebaseLogin,
  linkExistingFirebaseAccount,
  getCurrentUser,
  updateProfile,
  changePassword,
  forgotPassword,
  resetPassword
}
