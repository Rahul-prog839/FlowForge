import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowUpRight, Clock3, Copy, Folder, FolderOpen, Globe2, Link2Off,
  LockKeyhole, MoreHorizontal, Pencil, Search, Share2, Trash2, Workflow, X
} from 'lucide-react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import WorkspaceShell from '../components/WorkspaceShell'
import { request, getFolders, moveDiagramToFolder } from '../services/api'

function updatedLabel(value) {
  if (!value) return 'Recently updated'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Recently updated'
  const minutes = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000))
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} hr ago`
  const days = Math.floor(hours / 24)
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days} days ago`
  return date.toLocaleDateString()
}

export default function MyDiagrams() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [diagrams, setDiagrams] = useState([])
  const [folders, setFolders] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)
  const [openMenuId, setOpenMenuId] = useState(null)

  const activeFolder = searchParams.get('folder') || 'all'

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [diagramResult, folderResult] = await Promise.all([
        request('/diagrams'),
        getFolders()
      ])
      const items = Array.isArray(diagramResult?.diagrams)
        ? diagramResult.diagrams
        : Array.isArray(diagramResult?.items) ? diagramResult.items : []
      setDiagrams(items)
      setFolders(Array.isArray(folderResult?.folders) ? folderResult.folders : [])
    } catch (error) {
      toast.error(error.message || 'Unable to load your diagrams.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    const close = event => {
      if (!event.target.closest('.ff-diagram-actions')) setOpenMenuId(null)
    }
    const escape = event => {
      if (event.key === 'Escape') setOpenMenuId(null)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', escape)
    }
  }, [])

  const counts = useMemo(() => ({
    all: diagrams.length,
    unfiled: diagrams.filter(item => !item.folder).length,
    byFolder: folders.reduce((acc, folder) => {
      acc[folder._id] = diagrams.filter(item =>
        String(item.folder?._id || item.folder || '') === String(folder._id)
      ).length
      return acc
    }, {})
  }), [diagrams, folders])

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase()
    return diagrams.filter(item => {
      const folderId = String(item.folder?._id || item.folder || '')
      const inFolder = activeFolder === 'all'
        || (activeFolder === 'unfiled' && !folderId)
        || folderId === activeFolder
      const matches = !term || [
        item.title, item.description, item.category
      ].filter(Boolean).some(value => String(value).toLowerCase().includes(term))
      return inFolder && matches
    })
  }, [diagrams, search, activeFolder])

  const activeFolderName = folders.find(folder => folder._id === activeFolder)?.name
  const heading = activeFolderName || (activeFolder === 'unfiled' ? 'Unfiled diagrams' : 'All diagrams')

  const setFolder = id => {
    if (id === 'all') setSearchParams({})
    else setSearchParams({ folder: id })
    setOpenMenuId(null)
  }

  const updateDiagram = (id, updater) => setDiagrams(items =>
    items.map(item => item._id === id ? updater(item) : item)
  )

  const handleRename = async diagram => {
    const entered = window.prompt('Enter a new diagram name:', diagram.title || '')
    if (entered === null) return
    const title = entered.trim()
    if (!title) return toast.error('Diagram name cannot be empty.')
    if (title.length > 140) return toast.error('Diagram name must be 140 characters or fewer.')
    setBusyId(diagram._id)
    setOpenMenuId(null)
    try {
      const result = await request(`/diagrams/${diagram._id}`, {
        method: 'PUT', body: JSON.stringify({ title })
      })
      updateDiagram(diagram._id, item => ({ ...item, ...(result.diagram || {}), title }))
      toast.success('Diagram renamed.')
    } catch (error) {
      toast.error(error.message || 'Unable to rename this diagram.')
    } finally {
      setBusyId(null)
    }
  }

  const handleMove = async (diagram, folderId) => {
    setBusyId(diagram._id)
    setOpenMenuId(null)
    try {
      await moveDiagramToFolder(diagram._id, folderId || null)
      updateDiagram(diagram._id, item => ({ ...item, folder: folderId || null }))
      toast.success(folderId ? `Moved to ${folders.find(f => f._id === folderId)?.name || 'folder'}.` : 'Moved to Unfiled.')
    } catch (error) {
      toast.error(error.message || 'Unable to move this diagram.')
    } finally {
      setBusyId(null)
    }
  }

  const handleDuplicate = async diagram => {
    setBusyId(diagram._id)
    setOpenMenuId(null)
    try {
      const result = await request('/diagrams', {
        method: 'POST',
        body: JSON.stringify({
          title: `${diagram.title || 'Untitled diagram'} (Copy)`,
          description: diagram.description || '',
          category: diagram.category || 'Uncategorized',
          folder: diagram.folder?._id || diagram.folder || null,
          nodes: diagram.nodes || [],
          edges: diagram.edges || []
        })
      })
      if (result.diagram) setDiagrams(items => [result.diagram, ...items])
      else await load()
      toast.success('Diagram duplicated.')
    } catch (error) {
      toast.error(error.message || 'Unable to duplicate this diagram.')
    } finally {
      setBusyId(null)
    }
  }

  const handleShare = async diagram => {
    setBusyId(diagram._id)
    setOpenMenuId(null)
    try {
      const result = await request(`/diagrams/${diagram._id}/share`, { method: 'POST' })
      if (!result.shareUrl) throw new Error('The server did not return a sharing link.')
      try {
        await navigator.clipboard.writeText(result.shareUrl)
        toast.success('Sharing link copied.')
      } catch {
        window.prompt('Copy this sharing link:', result.shareUrl)
      }
      updateDiagram(diagram._id, item => ({ ...item, isShared: true }))
    } catch (error) {
      toast.error(error.message || 'Unable to share this diagram.')
    } finally {
      setBusyId(null)
    }
  }

  const handleUnshare = async diagram => {
    if (!window.confirm(`Disable the public link for "${diagram.title}"?`)) return
    setBusyId(diagram._id)
    setOpenMenuId(null)
    try {
      await request(`/diagrams/${diagram._id}/share`, { method: 'DELETE' })
      updateDiagram(diagram._id, item => ({ ...item, isShared: false }))
      toast.success('Public sharing disabled.')
    } catch (error) {
      toast.error(error.message || 'Unable to disable sharing.')
    } finally {
      setBusyId(null)
    }
  }

  const handleDelete = async diagram => {
    if (!window.confirm(`Delete "${diagram.title}"? This cannot be undone.`)) return
    setBusyId(diagram._id)
    setOpenMenuId(null)
    try {
      await request(`/diagrams/${diagram._id}`, { method: 'DELETE' })
      setDiagrams(items => items.filter(item => item._id !== diagram._id))
      toast.success('Diagram deleted.')
    } catch (error) {
      toast.error(error.message || 'Unable to delete this diagram.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <WorkspaceShell title="My diagrams" eyebrow="DIAGRAM LIBRARY">
      <div className="ff-my-diagrams-page ff-separated-page">
        <section className="ff-separated-hero ff-diagrams-hero">
          <div>
            <span className="ff-eyebrow">YOUR WORKSPACE</span>
            <h1>{heading}<span>.</span></h1>
            <p>Browse and manage the diagrams you have created in FlowForge.</p>
          </div>
          <button className="ff-primary-action" type="button" onClick={() => navigate('/app/editor')}>
            <Workflow size={17} /> New diagram
          </button>
        </section>

        <section className="ff-diagram-library-panel">
          <div className="ff-diagram-toolbar">
            <div className="ff-folder-filters" aria-label="Filter diagrams by folder">
              <button type="button" className={activeFolder === 'all' ? 'active' : ''} onClick={() => setFolder('all')}>
                <Workflow size={15} /> All diagrams <span>{counts.all}</span>
              </button>
              {folders.map(folder => (
                <button type="button" key={folder._id} className={activeFolder === folder._id ? 'active' : ''} onClick={() => setFolder(folder._id)}>
                  <Folder size={15} /> {folder.name} <span>{counts.byFolder[folder._id] || 0}</span>
                </button>
              ))}
              <button type="button" className={activeFolder === 'unfiled' ? 'active' : ''} onClick={() => setFolder('unfiled')}>
                <FolderOpen size={15} /> Unfiled <span>{counts.unfiled}</span>
              </button>
            </div>
            <label className="ff-diagram-search">
              <Search size={16} />
              <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search diagrams..." aria-label="Search diagrams" />
              {search && <button type="button" onClick={() => setSearch('')} aria-label="Clear search"><X size={14} /></button>}
            </label>
          </div>

          <div className="ff-diagram-list-heading">
            <div><h2>{heading}</h2><p>{visible.length} {visible.length === 1 ? 'diagram' : 'diagrams'} found</p></div>
            <span className="ff-count-label">{activeFolder === 'all' ? 'ALL WORK' : 'FILTERED VIEW'}</span>
          </div>

          {loading ? (
            <div className="ff-page-state">Loading your diagrams…</div>
          ) : visible.length === 0 ? (
            <div className="ff-page-state ff-diagrams-empty">
              <span className="ff-empty-icon"><Workflow size={25} /></span>
              <strong>{search ? 'No matching diagrams' : 'No diagrams in this view'}</strong>
              <p>{search ? 'Try a different search term.' : 'Create a diagram or choose another folder filter.'}</p>
              {!search && <button className="ff-primary-action" type="button" onClick={() => navigate('/app/editor')}><Workflow size={16} /> Create diagram</button>}
            </div>
          ) : (
            <div className="ff-diagram-table-wrap">
              <table className="ff-diagram-table ff-separated-table">
                <thead><tr><th>Diagram</th><th>Folder</th><th>Last edited</th><th>Access</th><th>Open</th><th aria-label="Actions" /></tr></thead>
                <tbody>
                  {visible.map(item => {
                    const folderId = String(item.folder?._id || item.folder || '')
                    const folder = folders.find(value => value._id === folderId)
                    const busy = busyId === item._id
                    return (
                      <tr key={item._id}>
                        <td>
                          <div className="ff-diagram-name-cell">
                            <span className="ff-diagram-row-icon"><Workflow size={18} /></span>
                            <span><strong>{item.title || 'Untitled diagram'}</strong><small>{item.category || 'Uncategorized'} · {item.nodes?.length || 0} steps</small></span>
                          </div>
                        </td>
                        <td><span className="ff-diagram-folder-cell"><Folder size={14} />{folder?.name || 'Unfiled'}</span></td>
                        <td><span className="ff-diagram-date-cell"><Clock3 size={14} />{updatedLabel(item.updatedAt || item.createdAt)}</span></td>
                        <td>
                          <button type="button" className={`ff-access-pill ${item.isShared ? 'is-shared' : 'is-private'}`} disabled={busy} onClick={() => item.isShared ? handleUnshare(item) : handleShare(item)}>
                            {item.isShared ? <Globe2 size={13} /> : <LockKeyhole size={13} />}
                            {busy ? 'Updating…' : item.isShared ? 'Shared' : 'Private'}
                          </button>
                        </td>
                        <td><button type="button" className="ff-diagram-open-link" onClick={() => navigate(`/app/editor/${item._id}`)}><ArrowUpRight size={16} /> Open</button></td>
                        <td className="ff-diagram-actions-cell">
                          <div className="ff-diagram-actions">
                            <button type="button" className="ff-diagram-menu-trigger" disabled={busy} onClick={() => setOpenMenuId(current => current === item._id ? null : item._id)} aria-label={`More actions for ${item.title}`} aria-expanded={openMenuId === item._id}>
                              <MoreHorizontal size={19} />
                            </button>
                            {openMenuId === item._id && (
                              <div className="ff-diagram-menu" role="menu">
                                <button type="button" role="menuitem" onClick={() => handleRename(item)}><Pencil size={14} /> Rename</button>
                                <div className="ff-menu-caption">MOVE TO FOLDER</div>
                                <button type="button" role="menuitem" onClick={() => handleMove(item, null)}><FolderOpen size={14} /> Unfiled { !folderId && '✓' }</button>
                                {folders.map(folderOption => (
                                  <button type="button" role="menuitem" key={folderOption._id} onClick={() => handleMove(item, folderOption._id)}>
                                    <Folder size={14} /> {folderOption.name} {folderId === folderOption._id && '✓'}
                                  </button>
                                ))}
                                <button type="button" role="menuitem" onClick={() => handleDuplicate(item)}><Copy size={14} /> Duplicate</button>
                                {item.isShared
                                  ? <button type="button" role="menuitem" onClick={() => handleUnshare(item)}><Link2Off size={14} /> Stop sharing</button>
                                  : <button type="button" role="menuitem" onClick={() => handleShare(item)}><Share2 size={14} /> Share</button>}
                                <button type="button" role="menuitem" className="danger" onClick={() => handleDelete(item)}><Trash2 size={14} /> Delete</button>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </WorkspaceShell>
  )
}
