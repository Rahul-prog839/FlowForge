import { useEffect, useMemo, useState } from 'react'
import { Activity, ArrowRight, Bell, Clock3, FilePlus2, FolderOpen, GitBranch, Layers3, MessageSquare, Plus, Sparkles, Workflow } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import WorkspaceShell from '../components/WorkspaceShell'
import { useAuth } from '../context/AuthContext'
import { request } from '../services/api'

function FlowThumb({ index = 0 }) {
  return <div className={`ff-dash-thumb tone-${index % 3}`}><div className="ff-dash-flow"><i/><b/><i/><em/><i/><b/></div></div>
}
function relativeDate(value) {
  if (!value) return 'Recently updated'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Recently updated'
  const minutes = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000))
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes} min ago`
  if (minutes < 1440) return `${Math.floor(minutes / 60)} hours ago`
  if (minutes < 2880) return 'Yesterday'
  return `${Math.floor(minutes / 1440)} days ago`
}
export default function Dashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [diagrams, setDiagrams] = useState([])
  const [stats, setStats] = useState({ totalDiagrams: 0, totalSteps: 0, totalCategories: 0 })
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    let alive = true
    request('/diagrams').then(result => {
      if (!alive) return
      const rows = Array.isArray(result.diagrams) ? result.diagrams : []
      setDiagrams(rows)
      setStats({
        totalDiagrams: result.stats?.totalDiagrams ?? rows.length,
        totalSteps: result.stats?.totalSteps ?? rows.reduce((sum, item) => sum + (item.nodes?.length || 0), 0),
        totalCategories: result.stats?.totalCategories ?? new Set(rows.map(item => item.category).filter(Boolean)).size
      })
    }).catch(error => toast.error(error.message || 'Unable to load workspace')).finally(() => alive && setLoading(false))
    return () => { alive = false }
  }, [])
  const recent = useMemo(() => [...diagrams].sort((a,b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt)).slice(0,3), [diagrams])
  const name = user?.name?.trim().split(' ')[0] || 'there'
  return <WorkspaceShell title="Overview" eyebrow="YOUR WORKSPACE" showHeading={false}>
    <div className="ff-dashboard-heading"><div><h1>Good to have you here, <em>{name}.</em></h1><p>Bring your ideas together and turn the way things work into clear, connected diagrams.</p></div><button className="ff-new-button" onClick={() => navigate('/app/editor')}><Plus size={17}/> New diagram</button></div>
    <div className="ff-stat-grid">
      <article className="ff-stat-card"><span className="ff-stat-icon mint"><Workflow/></span><div><small>DIAGRAMS</small><strong>{loading ? '—' : String(stats.totalDiagrams).padStart(2,'0')}</strong><p>Total diagrams</p></div></article>
      <article className="ff-stat-card"><span className="ff-stat-icon amber"><GitBranch/></span><div><small>FLOW STEPS</small><strong>{loading ? '—' : stats.totalSteps}</strong><p>Across your diagrams</p></div></article>
      <article className="ff-stat-card"><span className="ff-stat-icon violet"><Layers3/></span><div><small>CATEGORIES</small><strong>{loading ? '—' : String(stats.totalCategories).padStart(2,'0')}</strong><p>Organized categories</p></div></article>
    </div>
    <div className="ff-section-heading"><div><span className="ff-eyebrow">MAKE SOMETHING</span><h2>Where would you like to start?</h2></div><p>Choose a starting point. You can always refine your flow later.</p></div>
    <div className="ff-start-grid">
      <Link to="/app/generate" className="ff-start-card featured"><span className="ff-start-icon"><Sparkles/></span><span><b>Start with a description</b><small>Turn your written process into a flowchart with AI.</small></span><ArrowRight/></Link>
      <Link to="/app/editor" className="ff-start-card"><span className="ff-start-icon"><Workflow/></span><span><b>Open a blank canvas</b><small>Build a diagram from the ground up.</small></span><ArrowRight/></Link>
    </div>
    <div className="ff-section-heading ff-recent-heading"><div><span className="ff-eyebrow">PICK UP WHERE YOU LEFT OFF</span><h2>Recent diagrams</h2><p>Your latest diagrams, ready to open and edit.</p></div><Link to="/app/diagrams">View all diagrams <ArrowRight size={15}/></Link></div>
    {loading ? <div className="ff-dash-loading">Loading your diagrams…</div> : recent.length ? <div className="ff-recent-grid">{recent.map((diagram,index)=><Link className="ff-recent-card" key={diagram._id} to={`/app/editor/${diagram._id}`}><FlowThumb index={index}/><div className="ff-recent-card-body"><b>{diagram.title || 'Untitled diagram'}</b><span>{diagram.category || 'Uncategorized'} <small>· {relativeDate(diagram.updatedAt || diagram.createdAt)}</small></span></div></Link>)}</div> : <div className="ff-empty ff-dashboard-empty"><Workflow/><b>Your workspace is ready</b><span>Create your first diagram or generate one with AI.</span></div>}
    <div className="ff-dashboard-bottom"><Link to="/app/diagrams"><FolderOpen/> <span><b>Organize your work</b><small>Manage projects, folders and diagrams</small></span><ArrowRight/></Link><Link to="/app/comments"><MessageSquare/> <span><b>Team discussions</b><small>Review comments and feedback</small></span><ArrowRight/></Link><Link to="/app/analytics"><Activity/> <span><b>Workspace insights</b><small>Explore your diagram activity</small></span><ArrowRight/></Link></div>
  </WorkspaceShell>
}
