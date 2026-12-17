
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Check,
  ExternalLink,
  MessageSquare,
  Send,
  CircleDot,
  Filter,
  UserPlus,
  X,
  RefreshCw
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import WorkspaceShell from '../components/WorkspaceShell'
import { request } from '../services/api'

export default function Comments() {
  const [diagrams, setDiagrams] = useState([])
  const [threads, setThreads] = useState([])
  const [selected, setSelected] = useState('')
  const [filter, setFilter] = useState('open')
  const [reply, setReply] = useState('')
  const [busy, setBusy] = useState(false)
  const [sending, setSending] = useState(false)
  const [updating, setUpdating] = useState(false)

  const [inviteOpen, setInviteOpen] = useState(false)
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteDiagramId, setInviteDiagramId] = useState('')
  const [inviting, setInviting] = useState(false)

  const load = useCallback(async () => {
    setBusy(true)

    try {
      const result = await request('/diagrams')
      const list = result.diagrams || []

      setDiagrams(list)

      const grouped = await Promise.all(
        list.map(async diagram => {
          try {
            const data = await request(
              `/workspace/diagrams/${diagram._id}/comments`
            )

            return (data.comments || []).map(comment => ({
              ...comment,
              diagramId: diagram._id,
              diagramTitle: diagram.title
            }))
          } catch (error) {
            console.error(
              `Unable to load comments for ${diagram.title}:`,
              error.message
            )
            return []
          }
        })
      )

      const all = grouped
        .flat()
        .sort(
          (a, b) =>
            new Date(a.createdAt).getTime() -
            new Date(b.createdAt).getTime()
        )

      setThreads(all)

      setSelected(current =>
        all.some(item => item._id === current)
          ? current
          : all.find(item => !item.parentComment)?._id || ''
      )
    } catch (error) {
      toast.error(error.message || 'Unable to load comments.')
    } finally {
      setBusy(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const visible = useMemo(
    () =>
      threads.filter(item =>
        filter === 'all'
          ? true
          : filter === 'resolved'
            ? item.resolved
            : !item.resolved
      ),
    [threads, filter]
  )

  const roots = visible.filter(item => !item.parentComment)

  const active =
    roots.find(item => item._id === selected) || roots[0]

  const messages = useMemo(() => {
    if (!active) return []

    return threads
      .filter(
        item =>
          item.diagramId === active.diagramId &&
          (
            item._id === active._id ||
            item.parentComment === active._id
          )
      )
      .sort(
        (a, b) =>
          new Date(a.createdAt).getTime() -
          new Date(b.createdAt).getTime()
      )
  }, [threads, active])

  useEffect(() => {
    if (active?.diagramId) {
      setInviteDiagramId(active.diagramId)
    }
  }, [active?.diagramId])

  const submit = async event => {
    event.preventDefault()

    if (!active || !reply.trim() || sending || active.resolved) return

    setSending(true)

    try {
      const data = await request(
        `/workspace/diagrams/${active.diagramId}/comments`,
        {
          method: 'POST',
          body: JSON.stringify({
            body: reply.trim(),
            parentComment: active._id
          })
        }
      )

      setThreads(items => [
        ...items,
        {
          ...data.comment,
          diagramId: active.diagramId,
          diagramTitle: active.diagramTitle
        }
      ])

      setReply('')
      toast.success('Reply posted')
    } catch (error) {
      toast.error(error.message || 'Unable to post reply.')
    } finally {
      setSending(false)
    }
  }

  const toggle = async item => {
    if (!item || updating) return

    setUpdating(true)

    try {
      const data = await request(
        `/workspace/diagrams/${item.diagramId}/comments/${item._id}`,
        { method: 'PATCH' }
      )

      setThreads(items =>
        items.map(row =>
          row._id === item._id
            ? { ...row, resolved: data.comment.resolved }
            : row
        )
      )

      toast.success(
        data.comment.resolved
          ? 'Thread resolved'
          : 'Thread reopened'
      )
    } catch (error) {
      toast.error(error.message || 'Unable to update thread.')
    } finally {
      setUpdating(false)
    }
  }

  const inviteCollaborator = async event => {
    event.preventDefault()

    const email = inviteEmail.trim().toLowerCase()

    if (!inviteDiagramId) {
      toast.error('Select a diagram first.')
      return
    }

    if (!email) {
      toast.error('Enter the collaborator email address.')
      return
    }

    setInviting(true)

    try {
      await request(
        `/workspace/diagrams/${inviteDiagramId}/collaborators`,
        {
          method: 'POST',
          body: JSON.stringify({ email })
        }
      )

      toast.success('Collaborator invited successfully.')
      setInviteEmail('')
      setInviteOpen(false)
    } catch (error) {
      toast.error(error.message || 'Unable to invite collaborator.')
    } finally {
      setInviting(false)
    }
  }

  const formatDate = value => {
    if (!value) return 'Just now'

    const date = new Date(value)

    if (Number.isNaN(date.getTime())) return ''

    return date.toLocaleString([], {
      dateStyle: 'medium',
      timeStyle: 'short'
    })
  }

  return (
    <WorkspaceShell
      title="Comments"
      eyebrow="TEAM WORKSPACE"
      showHeading={false}
    >
      <div className="ff-page-intro">
        <div>
          <span className="ff-eyebrow">TEAM WORKSPACE</span>
          <h1>Collaboration and comments</h1>
          <p>
            Keep diagram feedback in one place and track what still needs a reply.
          </p>
        </div>

        <div className="ff-comments-header-actions">
          <button
            type="button"
            className="ff-new-button ff-invite-trigger"
            onClick={() => {
              setInviteOpen(value => !value)
              if (!inviteDiagramId && active?.diagramId) {
                setInviteDiagramId(active.diagramId)
              }
            }}
          >
            <UserPlus size={16} />
            Invite collaborator
          </button>

          <Link
            className="ff-outline-button ff-comments-open-diagram"
            to={
              active
                ? `/app/editor/${active.diagramId}`
                : '/app/diagrams'
            }
          >
            <ExternalLink size={15} />
            Open diagram
          </Link>
        </div>
      </div>

      {inviteOpen && (
        <form
          className="ff-invite-panel"
          onSubmit={inviteCollaborator}
        >
          <div className="ff-invite-panel-heading">
            <div>
              <b>Invite a collaborator</b>
              <p>
                Invite an existing FlowForge user to work on a diagram.
              </p>
            </div>

            <button
              type="button"
              className="ff-icon-button"
              aria-label="Close invitation form"
              onClick={() => setInviteOpen(false)}
            >
              <X size={17} />
            </button>
          </div>

          <div className="ff-invite-fields">
            <label>
              <span>Diagram</span>
              <select
                value={inviteDiagramId}
                onChange={event => setInviteDiagramId(event.target.value)}
                required
              >
                <option value="">Select a diagram</option>
                {diagrams.map(diagram => (
                  <option key={diagram._id} value={diagram._id}>
                    {diagram.title}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span>Collaborator email</span>
              <input
                type="email"
                value={inviteEmail}
                onChange={event => setInviteEmail(event.target.value)}
                placeholder="teammate@example.com"
                required
              />
            </label>

            <button
              type="submit"
              className="ff-new-button"
              disabled={inviting || !diagrams.length}
            >
              <UserPlus size={15} />
              {inviting ? 'Inviting…' : 'Send invite'}
            </button>
          </div>

          {!diagrams.length && (
            <small className="ff-invite-note">
              Create a diagram before inviting collaborators.
            </small>
          )}
        </form>
      )}

      <div className="ff-comments-layout ff-comments-figma">
        <section className="ff-panel ff-inbox">
          <div className="ff-panel-title">
            <div>
              <h2>Inbox</h2>
              <small>{roots.length} conversations</small>
            </div>

            <button
              type="button"
              className="ff-icon-button"
              onClick={load}
              disabled={busy}
              title="Refresh comments"
              aria-label="Refresh comments"
            >
              <RefreshCw size={17} />
            </button>
          </div>

          <div className="ff-filter-tabs">
            {[
              ['open', 'Open'],
              ['resolved', 'Resolved'],
              ['all', 'All']
            ].map(([key, label]) => (
              <button
                type="button"
                className={filter === key ? 'selected' : ''}
                onClick={() => setFilter(key)}
                key={key}
              >
                {label}
                {key === 'open' && (
                  <span>
                    {threads.filter(
                      item => !item.parentComment && !item.resolved
                    ).length}
                  </span>
                )}
              </button>
            ))}
          </div>

          <div className="ff-thread-list">
            <div className="ff-thread-list-label">
              {filter === 'resolved'
                ? 'RESOLVED THREADS'
                : filter === 'all'
                  ? 'ALL CONVERSATIONS'
                  : 'OPEN THREADS'}
            </div>

            {roots.map(item => (
              <button
                type="button"
                key={item._id}
                onClick={() => setSelected(item._id)}
                className={`ff-thread-card ${
                  active?._id === item._id ? 'selected' : ''
                }`}
              >
                <div className="ff-thread-card-top">
                  <b>{item.diagramTitle}</b>
                  <span className={item.resolved ? 'resolved' : ''}>
                    {item.resolved ? 'Resolved' : 'Open'}
                  </span>
                </div>

                <strong>{item.body}</strong>

                <small>
                  {item.author?.name ||
                    item.author?.email ||
                    'Collaborator'}
                  {' · '}
                  {formatDate(item.createdAt)}
                </small>
              </button>
            ))}

            {!roots.length && (
              <div className="ff-empty">
                <MessageSquare />
                <b>
                  {busy
                    ? 'Loading conversations…'
                    : 'No conversations here'}
                </b>
                <span>
                  {filter === 'open'
                    ? 'Open diagram comments will appear here.'
                    : 'Try another filter or add a comment in a diagram.'}
                </span>
              </div>
            )}
          </div>

          <div className="ff-inbox-foot">
            <MessageSquare size={14} />
            Comments and replies from your diagrams appear here.
          </div>
        </section>

        <section className="ff-panel ff-thread-detail">
          {active ? (
            <>
              <div className="ff-detail-heading">
                <div>
                  <h2>{active.diagramTitle}</h2>
                  <p>
                    Diagram discussion · {messages.length} message
                    {messages.length === 1 ? '' : 's'} · Started{' '}
                    {formatDate(active.createdAt)}
                  </p>
                </div>

                <button
                  type="button"
                  className="ff-outline-button"
                  onClick={() => toggle(active)}
                  disabled={updating}
                >
                  {active.resolved ? (
                    <>
                      <CircleDot size={15} />
                      {updating ? 'Updating…' : 'Reopen thread'}
                    </>
                  ) : (
                    <>
                      <Check size={15} />
                      {updating ? 'Updating…' : 'Resolve thread'}
                    </>
                  )}
                </button>
              </div>

              <div className="ff-linked-node">
                <span className="ff-node-icon">
                  <CircleDot size={18} />
                </span>
                <div>
                  <small>LINKED COMMENT</small>
                  <b>{active.body}</b>
                </div>
                <Link to={`/app/editor/${active.diagramId}`}>
                  <ExternalLink size={15} />
                  Go to diagram
                </Link>
              </div>

              <div className="ff-message-list">
                {messages.map(item => (
                  <article className="ff-message" key={item._id}>
                    <span className="ff-message-avatar">
                      {(
                        item.author?.name ||
                        item.author?.email ||
                        'U'
                      )[0].toUpperCase()}
                    </span>

                    <div className="ff-message-bubble">
                      <div className="ff-message-meta">
                        <b>
                          {item.author?.name ||
                            item.author?.email ||
                            'Collaborator'}
                        </b>
                        <time>{formatDate(item.createdAt)}</time>
                      </div>
                      <p>{item.body}</p>
                    </div>
                  </article>
                ))}
              </div>

              <form className="ff-reply-box" onSubmit={submit}>
                <textarea
                  value={reply}
                  onChange={event => setReply(event.target.value)}
                  placeholder={
                    active.resolved
                      ? 'Reopen this thread to reply…'
                      : 'Write a reply…'
                  }
                  maxLength={2000}
                  disabled={sending || active.resolved}
                />

                <div>
                  <small>
                    Only members with access to the diagram can see this thread.
                  </small>
                  <button
                    className="ff-new-button"
                    type="submit"
                    disabled={
                      !reply.trim() || sending || active.resolved
                    }
                  >
                    <Send size={15} />
                    {sending ? 'Sending…' : 'Send reply'}
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div className="ff-empty ff-empty-detail">
              <MessageSquare />
              <b>
                {busy
                  ? 'Loading comments…'
                  : 'Select a conversation'}
              </b>
              <span>Choose a thread from the inbox to review it.</span>
            </div>
          )}
        </section>
      </div>
    </WorkspaceShell>
  )
}
