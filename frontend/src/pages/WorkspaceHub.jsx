import { useEffect, useMemo, useState } from 'react'
import {
  Activity, Bell, CheckCheck, MessageSquare, Share2, Workflow,
  RefreshCw, ArrowUpRight, ChartNoAxesCombined, Sparkles, CalendarDays
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { request } from '../services/api'
import { toast } from 'sonner'
import WorkspaceShell from '../components/WorkspaceShell'

const metricConfig = [
  {
    key: 'diagrams',
    label: 'Total diagrams',
    description: 'Your saved workflows',
    to: '/app/diagrams',
    icon: Workflow,
    tone: 'teal'
  },
  {
    key: 'nodes',
    label: 'Diagram nodes',
    description: 'Steps across your diagrams',
    to: '/app/diagrams',
    icon: Activity,
    tone: 'blue'
  },
  {
    key: 'shared',
    label: 'Shared diagrams',
    description: 'Available to collaborators',
    to: '/app/diagrams',
    icon: Share2,
    tone: 'violet'
  },
  {
    key: 'comments',
    label: 'Comments',
    description: 'Team discussion messages',
    to: '/app/comments',
    icon: MessageSquare,
    tone: 'amber'
  }
]

function formatDay(dateValue) {
  const date = new Date(`${dateValue}T00:00:00`)
  if (Number.isNaN(date.getTime())) return String(dateValue || '')
  return date.toLocaleDateString(undefined, { weekday: 'short' })
}

export default function WorkspaceHub({ mode = 'analytics' }) {
  const [analytics, setAnalytics] = useState(null)
  const [notifications, setNotifications] = useState([])
  const [unread, setUnread] = useState(0)
  const [loading, setLoading] = useState(true)

  const isNotifications = mode === 'notifications'

  const load = async () => {
    setLoading(true)
    try {
      if (isNotifications) {
        const result = await request('/workspace/notifications')
        setNotifications(result.notifications || [])
        setUnread(result.unread || 0)
      } else {
        const result = await request('/workspace/analytics')
        setAnalytics(result.analytics)
      }
    } catch (error) {
      toast.error(error.message || 'Unable to load workspace data.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [mode])

  useEffect(() => {
    if (!isNotifications) return undefined

    let stream
    let active = true
    const apiBase = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/$/, '')

    request('/events/ticket').then(({ ticket }) => {
      if (!active) return
      stream = new EventSource(`${apiBase}/events?ticket=${encodeURIComponent(ticket)}`)
      stream.addEventListener('notification', event => {
        const item = JSON.parse(event.data || '{}')
        setNotifications(current => [{
          _id: item.id,
          type: item.type,
          message: item.message,
          diagram: item.diagramId,
          createdAt: item.createdAt,
          readAt: null
        }, ...current])
        setUnread(current => current + 1)
      })
    }).catch(() => {})

    return () => {
      active = false
      stream?.close()
    }
  }, [isNotifications])

  const markRead = async () => {
    try {
      await request('/workspace/notifications/read', {
        method: 'POST',
        body: JSON.stringify({})
      })
      setNotifications(items => items.map(item => ({
        ...item,
        readAt: item.readAt || new Date().toISOString()
      })))
      setUnread(0)
      toast.success('Notifications marked as read.')
    } catch (error) {
      toast.error(error.message || 'Unable to mark notifications as read.')
    }
  }

  const activity = analytics?.activity || []
  const activityTotal = useMemo(
    () => activity.reduce((total, day) => total + (Number(day.count) || 0), 0),
    [activity]
  )
  const maxActivity = Math.max(1, ...activity.map(day => Number(day.count) || 0))

  return (
    <WorkspaceShell
      title={isNotifications ? 'Notifications' : 'Analytics'}
      eyebrow="WORKSPACE INSIGHTS"
      showHeading={false}
    >
      <div className={`ff-hub-page ${isNotifications ? 'ff-hub-page-notifications' : 'ff-hub-page-analytics'}`}>
        <header className="ff-hub-heading">
          <div className="ff-hub-heading-copy">
            <span className="ff-eyebrow">
              <span className="ff-hub-eyebrow-mark" />
              FLOWFORGE / {isNotifications ? 'TEAM UPDATES' : 'WORKSPACE INSIGHTS'}
            </span>
            <h1>{isNotifications ? 'Notifications' : 'Workspace analytics'}<em>.</em></h1>
            <p>
              {isNotifications
                ? 'Stay up to date with comments, mentions and collaboration activity.'
                : 'A clearer picture of your diagrams, productivity and collaboration.'}
            </p>
          </div>
          <div className="ff-hub-actions">
            {isNotifications && unread > 0 && (
              <button className="ff-hub-secondary-button" onClick={markRead}>
                <CheckCheck size={16} /> Mark all read
              </button>
            )}
            <button className="ff-hub-secondary-button" onClick={load} disabled={loading}>
              <RefreshCw size={16} className={loading ? 'ff-hub-spin' : ''} />
              {loading ? 'Refreshing' : 'Refresh'}
            </button>
          </div>
        </header>

        {loading ? (
          <div className="ff-hub-loading">
            <span className="ff-hub-loading-icon"><Activity size={22} /></span>
            <strong>Preparing your workspace insights</strong>
            <p>Fetching the latest workspace data…</p>
          </div>
        ) : isNotifications ? (
          <section className="ff-hub-notification-panel">
            <div className="ff-hub-section-heading">
              <div>
                <span className="ff-hub-kicker">YOUR INBOX</span>
                <h2>Recent updates</h2>
              </div>
              <span className="ff-hub-count">{notifications.length} updates</span>
            </div>

            {notifications.length ? (
              <div className="ff-hub-notification-list">
                {notifications.map(item => (
                  <article
                    className={`ff-hub-notification ${!item.readAt ? 'unread' : ''}`}
                    key={item._id}
                  >
                    <span className={`ff-hub-notification-icon ${item.type || 'default'}`}>
                      {item.type === 'mention'
                        ? <MessageSquare size={19} />
                        : item.type === 'share'
                          ? <Share2 size={19} />
                          : <Bell size={19} />}
                    </span>
                    <div className="ff-hub-notification-copy">
                      <strong>{item.message}</strong>
                      <small>{new Date(item.createdAt).toLocaleString()}</small>
                    </div>
                    {(item.diagram || item.diagramId) && (
                      <Link to={`/app/editor/${item.diagram || item.diagramId}`}>
                        Open diagram <ArrowUpRight size={15} />
                      </Link>
                    )}
                    {!item.readAt && <span className="ff-hub-unread-indicator" />}
                  </article>
                ))}
              </div>
            ) : (
              <div className="ff-hub-empty">
                <span className="ff-hub-empty-icon"><Bell size={25} /></span>
                <strong>You're all caught up</strong>
                <p>New mentions and collaboration activity will appear here.</p>
              </div>
            )}
          </section>
        ) : analytics ? (
          <>
            <section className="ff-analytics-welcome">
              <div className="ff-analytics-welcome-copy">
                <span className="ff-analytics-welcome-label"><Sparkles size={14} /> YOUR WORKSPACE AT A GLANCE</span>
                <h2>Ideas into flows.<br /><span>Flows into progress.</span></h2>
                <p>Track the work you've created and the conversations happening around it.</p>
              </div>
              <div className="ff-analytics-art" aria-hidden="true">
                <div className="ff-analytics-art-orbit orbit-one" />
                <div className="ff-analytics-art-orbit orbit-two" />
                <div className="ff-analytics-flow-node node-start"><Workflow size={20} /></div>
                <div className="ff-analytics-flow-line line-one" />
                <div className="ff-analytics-flow-node node-middle"><Activity size={20} /></div>
                <div className="ff-analytics-flow-line line-two" />
                <div className="ff-analytics-flow-node node-end"><Share2 size={20} /></div>
                <span className="ff-analytics-art-dot dot-one" />
                <span className="ff-analytics-art-dot dot-two" />
              </div>
              <div className="ff-analytics-welcome-foot">
                <span><CalendarDays size={14} /> Workspace overview</span>
                <span>Live data from your workspace</span>
              </div>
            </section>

            <section className="ff-analytics-metrics-section">
              <div className="ff-hub-section-heading">
                <div>
                  <span className="ff-hub-kicker">WORKSPACE OVERVIEW</span>
                  <h2>Your activity, in numbers</h2>
                </div>
                <span className="ff-hub-count">4 key metrics</span>
              </div>

              <div className="ff-analytics-grid">
                {metricConfig.map(({ key, label, description, icon: Icon, tone, to }, index) => (
                  <Link
                    to={to}
                    className={`ff-analytics-card tone-${tone}`}
                    key={key}
                    aria-label={`Open ${label}`}
                  >
                    <div className="ff-analytics-card-top">
                      <span className="ff-analytics-card-icon"><Icon size={21} /></span>
                      <span className="ff-analytics-card-index">0{index + 1}</span>
                    </div>
                    <small>{label}</small>
                    <strong>{analytics[key] ?? 0}</strong>
                    <span className="ff-analytics-card-description">{description}</span>
                    <span className="ff-analytics-card-accent" aria-hidden="true" />
                    <span className="ff-analytics-card-open" aria-hidden="true"><ArrowUpRight size={15} /></span>
                  </Link>
                ))}
              </div>
            </section>

            <section className="ff-analytics-activity-panel">
              <div className="ff-analytics-activity-heading">
                <div>
                  <span className="ff-hub-kicker">THE LAST 7 DAYS</span>
                  <h2>Recent activity</h2>
                  <p>Diagram updates across your workspace.</p>
                </div>
                <div className="ff-activity-total">
                  <span><ChartNoAxesCombined size={17} /></span>
                  <div><strong>{activityTotal}</strong><small>updates this week</small></div>
                </div>
              </div>

              {activity.length ? (
                <div className="ff-activity-chart">
                  <div className="ff-activity-y-labels" aria-hidden="true">
                    <span>{maxActivity}</span>
                    <span>{Math.ceil(maxActivity / 2)}</span>
                    <span>0</span>
                  </div>
                  <div className="ff-activity-plot">
                    <div className="ff-activity-grid-lines" aria-hidden="true">
                      <i /><i /><i />
                    </div>
                    <div className="ff-activity-columns">
                      {activity.map((day, index) => {
                        const count = Number(day.count) || 0
                        const height = count === 0 ? 0 : Math.max(5, (count / maxActivity) * 100)
                        return (
                          <div className="ff-activity-column" key={day._id || index}>
                            <span className="ff-activity-value">{count}</span>
                            <div className="ff-activity-bar-track">
                              <span
                                className="ff-activity-bar"
                                style={{ height: `${height}%` }}
                                title={`${count} updates`}
                              />
                            </div>
                            <small>{formatDay(day._id)}</small>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="ff-hub-empty ff-activity-empty">
                  <span className="ff-hub-empty-icon"><Activity size={25} /></span>
                  <strong>No recent diagram activity</strong>
                  <p>Your diagram updates will appear here as you work.</p>
                </div>
              )}
              <div className="ff-activity-footer">
                <span><i /> Diagram updates</span>
                <span>Activity is based on the last seven days</span>
              </div>
            </section>
          </>
        ) : (
          <div className="ff-hub-empty">
            <span className="ff-hub-empty-icon"><Activity size={25} /></span>
            <strong>No analytics available</strong>
            <p>Workspace analytics could not be loaded.</p>
          </div>
        )}
      </div>
    </WorkspaceShell>
  )
}
