
const router = require('express').Router()

const {
  register,
  login,
  firebaseLogin,
  getCurrentUser,
  updateProfile,
  changePassword,
  forgotPassword,
  resetPassword
} = require('../controllers/authController')

const protect = require('../middleware/auth')

// Registration and authentication
router.post('/register', register)
router.post('/login', login)
router.post('/firebase', firebaseLogin)

// Account management
router.get('/me', protect, getCurrentUser)
router.patch('/profile', protect, updateProfile)
router.patch('/change-password', protect, changePassword)

// Password recovery
router.post('/forgot-password', forgotPassword)
router.post('/reset-password', resetPassword)

module.exports = router
