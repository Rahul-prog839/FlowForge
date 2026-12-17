import { useEffect, useRef, useState } from 'react'
import {
  Activity, Bell, ChevronDown, FilePlus2, FolderOpen, History,
  LayoutDashboard, LogOut, MessageSquare, Settings, Sparkles,
  Workflow, Search, Plus
} from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Brand from './Brand'

const groups = [
  {
    label: 'WORKSPACE',
    items: [
      { label: 'Overview', to: '/app', icon: LayoutDashboard },
      { label: 'Projects', to: '/app/projects', icon: FilePlus2 },
      { label: 'My diagrams', to: '/app/diagrams', icon: Workflow },
      { label: 'Templates', to: '/app/templates', icon: FolderOpen },
    ]
  },
  {
    label: 'TOOLS',
    items: [
      { label: 'AI Generator', to: '/app/generate', icon: Sparkles },
    ]
  },
  {
    label: 'TEAM',
    items: [
      { label: 'Comments', to: '/app/comments', icon: MessageSquare },
      { label: 'Version history', to: '/app/versions', icon: History },
    ]
  },
  {
    label: 'INSIGHTS',
    items: [
      { label: 'Analytics', to: '/app/analytics', icon: Activity },
      { label: 'Notifications', to: '/app/notifications', icon: Bell },
    ]
  },
  {
    label: 'ACCOUNT',
    items: [
      { label: 'Settings', to: '/app/settings', icon: Settings },
    ]
  },
]

export default function WorkspaceShell({
  title,
  eyebrow = 'WORKSPACE',
  children,
  showHeading = true
}) {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const [profileOpen, setProfileOpen] = useState(false)
  const [notificationOpen, setNotificationOpen] = useState(false)
  const profileRef = useRef(null)
  const notificationRef = useRef(null)

  useEffect(() => {
    const close = event => {
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setProfileOpen(false)
      }
      if (notificationRef.current && !notificationRef.current.contains(event.target)) {
        setNotificationOpen(false)
      }
    }

    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  const signOut = async () => {
    await logout()
    navigate('/signin', { replace: true })
  }

  const initials = (user?.name || user?.email || 'A')
    .trim()
    .charAt(0)
    .toUpperCase()

  const isCommentsPage = title === 'Comments'

  return (
    <div className={`ff-shell${isCommentsPage ? ' ff-comments-shell' : ''}`}>
      <aside className="ff-sidebar">
        <div className="ff-brand">
          <Brand />
        </div>

        <nav className="ff-nav" aria-label="Main navigation">
          {groups.map(group => (
            <div className="ff-nav-group" key={group.label}>
              <div className="ff-nav-label">{group.label}</div>
              {group.items.map(item => {
                const active = location.pathname === item.to ||
                  (item.to === '/app' && location.pathname === '/app')

                return (
                  <Link
                    key={item.to}
                    className={`ff-nav-link${active ? ' active' : ''}`}
                    to={item.to}
                  >
                    <item.icon size={18} />
                    <span>{item.label}</span>
                  </Link>
                )
              })}
            </div>
          ))}
        </nav>
        {/* The old bottom-left account/help panel has been removed. */}
      </aside>

      <main className="ff-main">
        <header className="ff-topbar">
          <div className="ff-crumb">
            <span>Workspace</span>
            <i>/</i>
            <b>{title}</b>
          </div>

          <div className="ff-top-actions">
            {/* Keep the Comments header clear: no workspace search or New diagram button here. */}

            <div className="ff-top-menu-anchor" ref={notificationRef}>
              <button
                className="ff-icon-button"
                aria-label="Notifications"
                onClick={() => setNotificationOpen(value => !value)}
              >
                <Bell size={19} />
              </button>
              {notificationOpen && (
                <div className="ff-top-popover">
                  <b>Notifications</b>
                  <p>View mentions, comments and collaboration updates.</p>
                  <Link
                    to="/app/notifications"
                    onClick={() => setNotificationOpen(false)}
                  >
                    Open notifications
                  </Link>
                </div>
              )}
            </div>

            <div className="ff-top-menu-anchor" ref={profileRef}>
              <button
                className="ff-profile-button"
                onClick={() => setProfileOpen(value => !value)}
                aria-label="Open profile menu"
              >
                {initials}
                <ChevronDown size={13} />
              </button>

              {profileOpen && (
                <div className="ff-account-menu ff-top-account-menu">
                  <div className="ff-account-menu-heading">
                    <b>{user?.name || 'My account'}</b>
                    <small>{user?.email || ''}</small>
                  </div>
                  <Link
                    to="/app/settings"
                    onClick={() => setProfileOpen(false)}
                  >
                    <Settings size={16} /> Settings
                  </Link>
                  <button
                    type="button"
                    className="ff-signout-button"
                    onClick={signOut}
                  >
                    <LogOut size={16} /> Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <section className="ff-page">
          {showHeading && (
            <div className="ff-page-heading">
              <div>
                <span className="ff-eyebrow">{eyebrow}</span>
                <h1>{title}</h1>
              </div>
            </div>
          )}
          {children}
        </section>
      </main>
    </div>
  )
}
