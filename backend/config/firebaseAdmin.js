const admin = require('firebase-admin')

let initialized = false

function getFirebaseAuth() {
  const projectId = process.env.FIREBASE_PROJECT_ID
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n')

  if (!projectId || !clientEmail || !privateKey) {
    const error = new Error('Firebase Admin is not configured. Add the Firebase Admin credentials to backend/.env.')
    error.status = 503
    throw error
  }

  if (!initialized) {
    const app = admin.initializeApp({
      credential: admin.credential.cert({
        projectId,
        clientEmail,
        privateKey
      })
    })
    initialized = true
    return admin.auth(app)
  }

  return admin.auth()
}

module.exports = { getFirebaseAuth }
