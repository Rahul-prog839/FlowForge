
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, LockKeyhole } from 'lucide-react'
import { toast } from 'sonner'
import Brand from '../components/Brand'
import { request } from '../services/api'

export default function ResetPassword() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()

  const token = searchParams.get('token') || ''

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (event) => {
    event.preventDefault()

    if (!token) {
      toast.error('Invalid or missing password reset link.')
      return
    }

    if (password.length < 8 || password.length > 72) {
      toast.error('Password must be between 8 and 72 characters.')
      return
    }

    if (password !== confirmPassword) {
      toast.error('Passwords do not match.')
      return
    }

    setLoading(true)

    try {
      const result = await request('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, password })
      })

      toast.success(result.message || 'Password reset successfully.')
      navigate('/signin', { replace: true })
    } catch (error) {
      toast.error(error.message || 'Unable to reset your password.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-side">
        <div className="auth-side-top">
          <Brand light />
          <Link to="/" className="auth-back">
            <ArrowLeft size={16} /> Home
          </Link>
        </div>

        <div className="auth-side-content">
          <div className="auth-art">
            <div className="art-node art-start">Secure</div>
            <div className="art-line" />
            <div className="art-node">Reset your password</div>
            <div className="art-line" />
            <div className="art-node">Continue creating</div>
          </div>
          <p>A fresh start, securely.</p>
          <span>Get back to mapping your ideas.</span>
        </div>

        <div className="auth-side-bottom">
          A clearer space for every process.
        </div>
      </div>

      <main className="auth-main">
        <div className="auth-mobile-brand">
          <Brand />
        </div>

        <form className="auth-form" onSubmit={submit}>
          <div className="eyebrow">FLOWFORGE WORKSPACE</div>

          <h1>Create a new password</h1>

          <p>
            Choose a strong password to secure your FlowForge account.
          </p>

          {!token ? (
            <>
              <p role="alert">
                This reset link is invalid or incomplete. Request a new one.
              </p>
              <Link to="/forgot" className="button button-teal auth-submit">
                Request a new link <ArrowRight size={17} />
              </Link>
            </>
          ) : (
            <>
              <label>
                New password
                <input
                  required
                  minLength={8}
                  maxLength={72}
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={event => setPassword(event.target.value)}
                  placeholder="At least 8 characters"
                />
              </label>

              <label>
                Confirm new password
                <input
                  required
                  minLength={8}
                  maxLength={72}
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={event => setConfirmPassword(event.target.value)}
                  placeholder="Re-enter your password"
                />
              </label>

              <button
                className="button button-teal auth-submit"
                disabled={loading}
                type="submit"
              >
                {loading ? 'Updating password…' : 'Reset password'}
                <LockKeyhole size={17} />
              </button>
            </>
          )}

          <div className="auth-switch">
            Remembered your password? <Link to="/signin">Sign in</Link>
          </div>
        </form>
      </main>
    </div>
  )
}
