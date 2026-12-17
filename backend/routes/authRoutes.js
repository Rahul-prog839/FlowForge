
const router = require('express').Router()

const {
  register,
  login,
  firebaseLogin,
  getCurrentUser,
  updateProfile,
  changePassword,
  forgotPassword
} = require('../controllers/authController')

const protect = require('../middleware/auth')

router.post('/register', register)
router.post('/login', login)
router.post('/firebase', firebaseLogin)
router.get('/me', protect, getCurrentUser)
router.patch('/profile', protect, updateProfile)
router.patch('/change-password', protect, changePassword)
router.post('/forgot-password', forgotPassword)

module.exports = router
