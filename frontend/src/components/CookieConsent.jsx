import { useEffect, useState } from 'react'
import { Cookie, Settings2, X } from 'lucide-react'
import { Link } from 'react-router-dom'

const STORAGE_KEY = 'flowforge_cookie_preferences'
const defaults = { essential: true, analytics: false, personalization: false }

export default function CookieConsent() {
  const [preferences, setPreferences] = useState(defaults)
  const [visible, setVisible] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (!saved) setVisible(true)
    else {
      try { setPreferences({ ...defaults, ...JSON.parse(saved), essential: true }) }
      catch { setVisible(true) }
    }
  }, [])

  const save = next => {
    const value = { ...next, essential: true, savedAt: new Date().toISOString() }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(value))
    setPreferences(value)
    setVisible(false)
    setSettingsOpen(false)
  }

  useEffect(() => {
    const openSettings = () => { setVisible(true); setSettingsOpen(true) }
    window.addEventListener('flowforge:cookie-settings', openSettings)
    return () => window.removeEventListener('flowforge:cookie-settings', openSettings)
  }, [])

  if (!visible) return null

  return <>
    <section className="cookie-banner" aria-label="Cookie preferences">
      <div className="cookie-banner-icon"><Cookie size={20}/></div>
      <div className="cookie-banner-copy"><strong>Your privacy matters</strong><p>FlowForge uses essential browser storage to keep the application working. You can choose whether to allow optional preferences and analytics storage.</p><div className="cookie-banner-links"><Link to="/cookies">Cookie policy</Link><Link to="/privacy">Privacy policy</Link></div></div>
      <div className="cookie-banner-actions"><button className="cookie-text-button" onClick={() => setSettingsOpen(true)}><Settings2 size={15}/> Preferences</button><button className="cookie-accept" onClick={() => save({ ...defaults, analytics: true, personalization: true })}>Accept all</button><button className="cookie-reject" onClick={() => save(defaults)}>Essential only</button></div>
      <button className="cookie-close" aria-label="Close cookie notice" onClick={() => save(defaults)}><X size={17}/></button>
    </section>
    {settingsOpen && <div className="cookie-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setSettingsOpen(false) }}><section className="cookie-modal" role="dialog" aria-modal="true" aria-labelledby="cookie-settings-title"><div className="cookie-modal-heading"><div><span className="eyebrow">YOUR CHOICES</span><h2 id="cookie-settings-title">Cookie preferences</h2></div><button className="cookie-close-inline" onClick={() => setSettingsOpen(false)} aria-label="Close preferences"><X size={18}/></button></div><p className="cookie-modal-intro">Choose which optional browser storage categories FlowForge may use. Essential storage is always active because it supports core application functions.</p><div className="cookie-choice"><div><strong>Essential</strong><p>Authentication, security and core application functionality.</p></div><span className="cookie-required">Always on</span></div><label className="cookie-choice"><div><strong>Analytics</strong><p>Helps understand feature usage and improve the experience. Not enabled unless configured.</p></div><input type="checkbox" checked={preferences.analytics} onChange={event => setPreferences(current => ({ ...current, analytics: event.target.checked }))}/></label><label className="cookie-choice"><div><strong>Personalization</strong><p>Remembers optional interface preferences on this device.</p></div><input type="checkbox" checked={preferences.personalization} onChange={event => setPreferences(current => ({ ...current, personalization: event.target.checked }))}/></label><div className="cookie-modal-actions"><button className="cookie-reject" onClick={() => save(defaults)}>Essential only</button><button className="cookie-accept" onClick={() => save(preferences)}>Save preferences</button></div></section></div>}
  </>
}
