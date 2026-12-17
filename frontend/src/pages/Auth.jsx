import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Github } from 'lucide-react'
import { toast } from 'sonner'
import Brand from '../components/Brand'
import { request } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { isFirebaseConfigured } from '../firebase'

function GoogleMark() {
  return <span className="social-google-mark" aria-hidden="true">G</span>
}

function getSocialError(error) {
  const code = error?.code || ''
  if (code === 'auth/popup-closed-by-user') return 'The sign-in window was closed before completing authentication.'
  if (code === 'auth/popup-blocked') return 'Your browser blocked the sign-in popup. Allow popups and try again.'
  if (code === 'auth/unauthorized-domain') return 'This website domain is not authorized in Firebase Authentication settings.'
  return error?.message || 'Social sign-in failed. Please try again.'
}

export default function Auth() {
  const location = useLocation()
  const mode = location.pathname === '/signup' ? 'signup' : location.pathname === '/forgot' ? 'forgot' : 'signin'
  const navigate = useNavigate()
  const { login, register, loginWithProvider, completeProviderLink } = useAuth()
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [loading, setLoading] = useState(false)
  const [socialLoading, setSocialLoading] = useState('')
  const signup = mode === 'signup'
  const forgot = mode === 'forgot'
  const title = signup ? 'Create your workspace' : forgot ? 'Reset your password' : 'Welcome back'

  const update = (field, value) => {
    setForm(current => ({ ...current, [field]: value }))
  }

  const submit = async (event) => {
    event.preventDefault()
    setLoading(true)

    try {
      if (forgot) {
        const result = await request('/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email: form.email })
        })
        toast.info(result.message)
      } else if (signup) {
        await register({
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password
        })
        toast.success('Your FlowForge account has been created.')
        navigate('/app', { replace: true })
      } else {
        await login({
          email: form.email.trim(),
          password: form.password
        })
        toast.success('Welcome back.')
        navigate('/app', { replace: true })
      }
    } catch (error) {
      toast.error(error.message)
    } finally {
      setLoading(false)
    }
  }

  const handleSocialLogin = async (provider) => {
    setSocialLoading(provider)
    try {
      await loginWithProvider(provider)
      toast.success(`Signed in with ${provider === 'google' ? 'Google' : 'GitHub'}.`)
      navigate('/app', { replace: true })
    } catch (error) {
      if (error.requiresPasswordVerification && error.idToken) {
        const existingPassword = window.prompt(
          `A FlowForge account already exists with this email. Enter your existing FlowForge password to securely connect ${provider === 'google' ? 'Google' : 'GitHub'} to that account.`
        )

        if (existingPassword === null) {
          toast.info('Account linking cancelled. Your existing account was not changed.')
          setSocialLoading('')
          return
        }

        try {
          await completeProviderLink({
            idToken: error.idToken,
            password: existingPassword
          })
          toast.success(`${provider === 'google' ? 'Google' : 'GitHub'} is now connected to your existing FlowForge account.`)
          navigate('/app', { replace: true })
        } catch (linkError) {
          toast.error(linkError.message)
        }
      } else {
        toast.error(getSocialError(error))
      }
    } finally {
      setSocialLoading('')
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-side">
        <div className="auth-side-top">
          <Brand light />
          <Link to="/" className="auth-back"><ArrowLeft size={16}/> Home</Link>
        </div>
        <div className="auth-side-content">
          <div className="auth-art">
            <div className="art-node art-start">Start</div>
            <div className="art-line"/>
            <div className="art-node">Map your next move</div>
            <div className="art-line"/>
            <div className="art-split"><span>Yes</span><span>No</span></div>
          </div>
          <p>Bring every step into view.</p>
          <span>Make room for clearer thinking.</span>
        </div>
        <div className="auth-side-bottom">A clearer space for every process.</div>
      </div>

      <main className="auth-main">
        <div className="auth-mobile-brand"><Brand/></div>
        <form className="auth-form" onSubmit={submit}>
          <div className="eyebrow">FLOWFORGE WORKSPACE</div>
          <h1>{title}</h1>
          <p>
            {signup
              ? 'Set up your account and start mapping ideas.'
              : forgot
                ? 'Enter your email and we’ll help you reset your password.'
                : 'Sign in to pick up where you left off.'}
          </p>

          {signup && (
            <label>
              Full name
              <input required minLength={2} maxLength={80} autoComplete="name"
                value={form.name} onChange={event => update('name', event.target.value)}
                placeholder="Your name" />
            </label>
          )}

          <label>
            Email address
            <input required type="email" autoComplete="email"
              value={form.email} onChange={event => update('email', event.target.value)}
              placeholder="you@example.com" />
          </label>

          {!forgot && (
            <label>
              Password
              <input required minLength={8} maxLength={72} type="password"
                autoComplete={signup ? 'new-password' : 'current-password'}
                value={form.password} onChange={event => update('password', event.target.value)}
                placeholder="At least 8 characters" />
            </label>
          )}

          {!signup && !forgot && (
            <div className="auth-forgot"><Link to="/forgot">Forgot password?</Link></div>
          )}

          <button className="button button-teal auth-submit" disabled={loading || Boolean(socialLoading)}>
            {loading ? 'Please wait…' : forgot ? 'Send reset instructions' : signup ? 'Create account' : 'Sign in'}
            <ArrowRight size={17}/>
          </button>

          {!forgot && (
            <>
              <div className="auth-divider"><span>OR CONTINUE WITH</span></div>
              <div className="auth-social-buttons">
                <button type="button" className="auth-social-button" disabled={!isFirebaseConfigured || loading || Boolean(socialLoading)}
                  onClick={() => handleSocialLogin('google')}>
                  <GoogleMark />
                  {socialLoading === 'google' ? 'Connecting…' : 'Google'}
                </button>
                <button type="button" className="auth-social-button" disabled={!isFirebaseConfigured || loading || Boolean(socialLoading)}
                  onClick={() => handleSocialLogin('github')}>
                  <Github size={18} />
                  {socialLoading === 'github' ? 'Connecting…' : 'GitHub'}
                </button>
              </div>
              {!isFirebaseConfigured && (
                <small className="auth-provider-note">Social sign-in will be available after Firebase configuration.</small>
              )}
            </>
          )}

          <div className="auth-switch">
            {signup ? 'Already have an account?' : 'New to FlowForge?'}{' '}
            <Link to={signup ? '/signin' : '/signup'}>{signup ? 'Sign in' : 'Create an account'}</Link>
          </div>

          <small className="auth-legal">
            By continuing, you agree to our <Link to="/terms">Terms</Link> and <Link to="/privacy">Privacy Policy</Link>.
          </small>
        </form>
      </main>
    </div>
  )
}
