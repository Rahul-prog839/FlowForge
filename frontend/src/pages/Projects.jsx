import { useCallback, useEffect, useMemo, useState } from 'react'
import { Folder, FolderPlus, Plus, ArrowUpRight, Layers3, Workflow, FolderOpen } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import WorkspaceShell from '../components/WorkspaceShell'
import { request, getFolders, createFolder } from '../services/api'

export default function Projects() {
  const navigate = useNavigate()
  const [folders, setFolders] = useState([])
  const [diagrams, setDiagrams] = useState([])
  const [loading, setLoading] = useState(true)
  const [showCreate, setShowCreate] = useState(false)
  const [folderName, setFolderName] = useState('')
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [folderResult, diagramResult] = await Promise.all([
        getFolders(),
        request('/diagrams')
      ])
      setFolders(Array.isArray(folderResult?.folders) ? folderResult.folders : [])
      const items = Array.isArray(diagramResult?.diagrams)
        ? diagramResult.diagrams
        : Array.isArray(diagramResult?.items) ? diagramResult.items : []
      setDiagrams(items)
    } catch (error) {
      toast.error(error.message || 'Unable to load projects.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const unfiledCount = useMemo(
    () => diagrams.filter(item => !item.folder).length,
    [diagrams]
  )

  const countForFolder = id => diagrams.filter(item =>
    String(item.folder?._id || item.folder || '') === String(id)
  ).length

  const handleCreate = async event => {
    event.preventDefault()
    const name = folderName.trim()
    if (!name) return toast.error('Enter a folder name.')
    setSaving(true)
    try {
      const result = await createFolder(name, 'teal')
      if (!result?.folder) throw new Error('The folder was not returned by the server.')
      setFolders(current => [...current, result.folder].sort((a, b) => a.name.localeCompare(b.name)))
      setFolderName('')
      setShowCreate(false)
      toast.success(`"${name}" created.`)
    } catch (error) {
      toast.error(error.message || 'Unable to create the folder.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <WorkspaceShell title="Projects" eyebrow="WORKSPACE">
      <div className="ff-projects-page ff-separated-page">
        <section className="ff-separated-hero">
          <div>
            <span className="ff-eyebrow">ORGANIZE YOUR WORK</span>
            <h1>Your projects<span>.</span></h1>
            <p>Create folders for related work and keep your workspace organized.</p>
          </div>
          <div className="ff-separated-actions">
            <button className="ff-secondary-action" type="button" onClick={() => setShowCreate(value => !value)}>
              <FolderPlus size={17} /> New folder
            </button>
            <button className="ff-primary-action" type="button" onClick={() => navigate('/app/editor')}>
              <Plus size={17} /> New diagram
            </button>
          </div>
        </section>

        {showCreate && (
          <form className="ff-create-folder-card" onSubmit={handleCreate}>
            <div>
              <strong>Create a project folder</strong>
              <span>Give a group of related diagrams a shared home.</span>
            </div>
            <input
              autoFocus
              maxLength={60}
              value={folderName}
              onChange={event => setFolderName(event.target.value)}
              placeholder="e.g. Website redesign"
              aria-label="Folder name"
            />
            <button className="ff-primary-action" type="submit" disabled={saving || !folderName.trim()}>
              {saving ? 'Creating…' : 'Create folder'}
            </button>
          </form>
        )}

        <section className="ff-project-summary">
          <div className="ff-summary-icon"><Layers3 size={20} /></div>
          <div><strong>{folders.length} project folders</strong><span>{diagrams.length} diagrams organized across your workspace</span></div>
          <div className="ff-summary-divider" />
          <div><strong>{unfiledCount} unfiled</strong><span>Diagrams waiting to be organized</span></div>
        </section>

        <section className="ff-project-collections">
          <div className="ff-section-heading">
            <div><span className="ff-eyebrow">PROJECT LIBRARY</span><h2>Folders</h2><p>Open a folder to view and manage its diagrams.</p></div>
            <span className="ff-count-label">{folders.length} {folders.length === 1 ? 'folder' : 'folders'}</span>
          </div>

          {loading ? (
            <div className="ff-page-state">Loading your project folders…</div>
          ) : folders.length ? (
            <div className="ff-project-card-grid">
              {folders.map(folder => (
                <Link className="ff-project-card" key={folder._id} to={`/app/diagrams?folder=${encodeURIComponent(folder._id)}`}>
                  <span className="ff-project-card-icon"><Folder size={22} /></span>
                  <span className="ff-project-card-copy">
                    <strong>{folder.name}</strong>
                    <small>{countForFolder(folder._id)} {countForFolder(folder._id) === 1 ? 'diagram' : 'diagrams'}</small>
                  </span>
                  <ArrowUpRight size={18} className="ff-project-card-arrow" />
                </Link>
              ))}
            </div>
          ) : (
            <div className="ff-page-state ff-project-empty">
              <span className="ff-empty-icon"><FolderOpen size={25} /></span>
              <strong>No project folders yet</strong>
              <p>Create your first folder to organize diagrams by project, subject, or team.</p>
              <button className="ff-primary-action" type="button" onClick={() => setShowCreate(true)}>
                <FolderPlus size={16} /> Create your first folder
              </button>
            </div>
          )}
        </section>

        <section className="ff-unfiled-callout">
          <div className="ff-unfiled-icon"><Workflow size={19} /></div>
          <div><strong>Looking for an individual diagram?</strong><span>Browse every diagram, search, share, rename, or move it from My diagrams.</span></div>
          <Link to="/app/diagrams">Go to My diagrams <ArrowUpRight size={15} /></Link>
        </section>
      </div>
    </WorkspaceShell>
  )
}
