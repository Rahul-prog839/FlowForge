
import {
  createContext,
  useContext,
  useEffect,
  useState
} from 'react'

import {
  signInWithPopup,
  signOut,
  linkWithCredential,
  GithubAuthProvider
} from 'firebase/auth'

import { request } from '../services/api'

import {
  auth,
  googleProvider,
  githubProvider,
  isFirebaseConfigured
} from '../firebase'

const AuthContext = createContext(null)

// Save the FlowForge backend session.
function saveSession(data) {
  if (!data?.token || !data?.user) {
    throw new Error('The server returned an invalid login response.')
  }

  localStorage.setItem('flowforge_token', data.token)
  localStorage.setItem('flowforge_user', JSON.stringify(data.user))

  return data.user
}

// Clear the FlowForge backend session.
function clearSession() {
  localStorage.removeItem('flowforge_token')
  localStorage.removeItem('flowforge_user')
}

// Authenticate the Firebase identity with the FlowForge backend.
async function authenticateWithBackend(idToken) {
  const result = await request('/auth/firebase', {
    method: 'POST',
    body: JSON.stringify({ idToken })
  })

  return saveSession(result)
}

// Handle GitHub account conflicts with an existing Google account.
async function handleExistingFirebaseAccount(error) {
  const pendingCredential =
    GithubAuthProvider.credentialFromError(error)

  const email = error.customData?.email

  if (!pendingCredential || !email) {
    throw new Error(
      'Could not retrieve the GitHub account details. Please try again.'
    )
  }

  // Authenticate using the existing Google account.
  const googleResult = await signInWithPopup(
    auth,
    googleProvider
  )

  const googleEmail =
    googleResult.user.email?.toLowerCase()

  if (!googleEmail || googleEmail !== email.toLowerCase()) {
    await signOut(auth)

    throw new Error(
      'Please select the same Google email address associated with your GitHub account.'
    )
  }

  // Link the pending GitHub credential to the Google Firebase account.
  const linkedResult = await linkWithCredential(
    googleResult.user,
    pendingCredential
  )

  // Refresh the Firebase token after linking.
  const idToken = await linkedResult.user.getIdToken(true)

  // Sign in to the existing FlowForge account.
  return authenticateWithBackend(idToken)
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  // Restore the existing FlowForge session.
  useEffect(() => {
    let active = true

    async function restoreSession() {
      const token = localStorage.getItem('flowforge_token')

      if (!token) {
        if (active) {
          setUser(null)
          setLoading(false)
        }
        return
      }

      try {
        const result = await request('/auth/me')

        if (active) {
          localStorage.setItem(
            'flowforge_user',
            JSON.stringify(result.user)
          )

          setUser(result.user)
        }
      } catch (error) {
        clearSession()

        if (active) {
          setUser(null)
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    restoreSession()

    return () => {
      active = false
    }
  }, [])

  // Email and password login.
  const login = async ({ email, password }) => {
    const result = await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    })

    const currentUser = saveSession(result)

    setUser(currentUser)

    return currentUser
  }

  // Create a new FlowForge account.
  const register = async ({ name, email, password }) => {
    const result = await request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password })
    })

    const currentUser = saveSession(result)

    setUser(currentUser)

    return currentUser
  }

  // Google and GitHub login.
  const loginWithProvider = async (providerName) => {
    if (!isFirebaseConfigured || !auth) {
      throw new Error(
        'Firebase authentication is not configured.'
      )
    }

    let provider

    if (providerName === 'google') {
      provider = googleProvider
    } else if (providerName === 'github') {
      provider = githubProvider
    } else {
      throw new Error('Unsupported sign-in provider.')
    }

    try {
      const result = await signInWithPopup(auth, provider)

      const idToken = await result.user.getIdToken()

      const currentUser = await authenticateWithBackend(idToken)

      setUser(currentUser)

      return currentUser
    } catch (error) {
      // Handle GitHub email conflict with Google.
      if (
        providerName === 'github' &&
        error.code === 'auth/account-exists-with-different-credential'
      ) {
        const currentUser =
          await handleExistingFirebaseAccount(error)

        setUser(currentUser)

        return currentUser
      }

      throw error
    }
  }

  // Link an existing FlowForge account using its password.
  const completeProviderLink = async ({ idToken, password }) => {
    const result = await request('/auth/firebase/link-existing', {
      method: 'POST',
      body: JSON.stringify({ idToken, password })
    })

    const currentUser = saveSession(result)

    setUser(currentUser)

    return currentUser
  }

  // Sign out of FlowForge and Firebase.
  const logout = async () => {
    clearSession()
    setUser(null)

    if (auth) {
      try {
        await signOut(auth)
      } catch (error) {
        console.error(
          'Firebase sign-out error:',
          error
        )
      }
    }
  }

  const updateUser = (nextUser) => {
    if (!nextUser) return
    localStorage.setItem('flowforge_user', JSON.stringify(nextUser))
    setUser(nextUser)
  }

  const value = {
    user,
    updateUser,
    loading,
    isAuthenticated: Boolean(user),
    login,
    register,
    loginWithProvider,
    completeProviderLink,
    logout
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

// Access authentication context from React components.
export function useAuth() {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error(
      'useAuth must be used inside an AuthProvider.'
    )
  }

  return context
}
