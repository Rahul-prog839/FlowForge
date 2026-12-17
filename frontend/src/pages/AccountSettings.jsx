import { useState } from 'react'
import { LockKeyhole, Save, ShieldCheck, UserRound } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { useAuth } from '../context/AuthContext'
import { request } from '../services/api'
import WorkspaceShell from '../components/WorkspaceShell'

export default function AccountSettings() {
  const { user, updateUser } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState(user?.name || '')
  const [savingProfile, setSavingProfile] = useState(false)
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [savingPassword, setSavingPassword] = useState(false)
  const providers = (user?.authProviders || ['password']).map(item => item === 'password' ? 'Email and password' : item[0].toUpperCase() + item.slice(1))
  const hasPassword = (user?.authProviders || []).includes('password')

  const saveProfile = async event => {
    event.preventDefault()
    setSavingProfile(true)
    try {
      const result = await request('/auth/profile', { method: 'PATCH', body: JSON.stringify({ name: name.trim() }) })
      updateUser(result.user)
      toast.success('Profile updated successfully.')
    } catch (error) {
      toast.error(error.message || 'Unable to update your profile.')
    } finally { setSavingProfile(false) }
  }

  const changePassword = async event => {
    event.preventDefault()
    if (passwords.newPassword !== passwords.confirmPassword) return toast.error('The new passwords do not match.')
    if (passwords.newPassword.length < 8) return toast.error('Use at least 8 characters for your new password.')
    setSavingPassword(true)
    try {
      await request('/auth/change-password', { method: 'PATCH', body: JSON.stringify({ currentPassword: passwords.currentPassword, newPassword: passwords.newPassword }) })
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' })
      toast.success('Password changed successfully.')
    } catch (error) {
      toast.error(error.message || 'Unable to change your password.')
    } finally { setSavingPassword(false) }
  }

  return <WorkspaceShell title="Profile and settings" eyebrow="ACCOUNT">
    <main className="settings-content ff-settings-page">
      <div className="settings-heading"><div className="settings-heading-icon"><UserRound size={22}/></div><div><span className="dash-kicker">YOUR ACCOUNT</span><h1>Account settings</h1><p>Manage your profile and sign-in security.</p></div></div>
      <section className="settings-card"><div className="settings-card-title"><UserRound size={18}/><div><h2>Profile information</h2><p>Update the name shown across your workspace.</p></div></div>
        <form onSubmit={saveProfile} className="settings-form"><label>Full name<input value={name} onChange={e => setName(e.target.value)} minLength={2} maxLength={80} required /></label><label>Email address<input value={user?.email || ''} readOnly disabled /></label><button className="button button-teal" disabled={savingProfile || name.trim() === user?.name}>{savingProfile ? 'Saving…' : <><Save size={16}/> Save changes</>}</button></form>
      </section>
      <section className="settings-card"><div className="settings-card-title"><ShieldCheck size={18}/><div><h2>Sign-in methods</h2><p>Services currently connected to this account.</p></div></div><div className="settings-provider-list">{providers.map(provider => <span key={provider}>{provider}</span>)}</div><p className="settings-note">Your email address and connected sign-in providers are shown here. Provider linking can be managed in a later update.</p></section>
      {hasPassword && <section className="settings-card"><div className="settings-card-title"><LockKeyhole size={18}/><div><h2>Change password</h2><p>Choose a new password for your FlowForge account.</p></div></div><form onSubmit={changePassword} className="settings-form"><label>Current password<input type="password" autoComplete="current-password" value={passwords.currentPassword} onChange={e => setPasswords(v => ({...v,currentPassword:e.target.value}))} required /></label><label>New password<input type="password" autoComplete="new-password" minLength={8} maxLength={72} value={passwords.newPassword} onChange={e => setPasswords(v => ({...v,newPassword:e.target.value}))} required /></label><label>Confirm new password<input type="password" autoComplete="new-password" minLength={8} maxLength={72} value={passwords.confirmPassword} onChange={e => setPasswords(v => ({...v,confirmPassword:e.target.value}))} required /></label><button className="button button-teal" disabled={savingPassword}>{savingPassword ? 'Updating…' : 'Update password'}</button></form></section>}
      <div className="settings-footer"><span>Changes are saved securely to your FlowForge account.</span><button type="button" className="settings-done" onClick={() => navigate('/app')}>Done</button></div>
    </main>
  </WorkspaceShell>
}
