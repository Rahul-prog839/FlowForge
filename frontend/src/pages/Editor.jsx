import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
  Background,
  BaseEdge,
  Controls,
  Handle,
  MiniMap,
  NodeResizer,
  MarkerType,
  Position,
  ReactFlow,
  useEdgesState,
  useNodesState,
  ViewportPortal
} from '@xyflow/react'
import {
  Download,
  History,
  Keyboard,
  ListChecks,
  AlertTriangle,
  CheckCircle2,
  RotateCcw,
  X,
  LayoutGrid,
  MousePointer2,
  Plus,
  Redo2,
  Save,
  Shapes,
  Sparkles,
  Undo2,
  Palette,
  WandSparkles,
  AlignLeft,
  AlignCenterHorizontal,
  AlignRight,
  AlignStartVertical,
  AlignCenterVertical,
  AlignEndVertical,
  Group,
  Ungroup,
  Grid3X3,
  Rows3,
  Columns3,
  MessageSquare,
  Users,
  Search,
  Hand,
  Type,
  StickyNote,
  GitBranch,
  FileText,
  Workflow,
  ChevronDown,
  PanelRight
} from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import Brand from '../components/Brand'
import BackButton from '../components/BackButton'
import { request } from '../services/api'
import { sampleEdges, sampleNodes } from '../data/sampleFlow'

const shapes = [
  { kind: 'start', label: 'Start / End', group: 'flowchart' },
  { kind: 'process', label: 'Process', group: 'flowchart' },
  { kind: 'decision', label: 'Decision', group: 'flowchart' },
  { kind: 'input', label: 'Data', group: 'flowchart' },
  { kind: 'document', label: 'Document', group: 'flowchart' },
  { kind: 'database', label: 'Database', group: 'flowchart' },
  { kind: 'text', label: 'Text label', group: 'annotations' },
  { kind: 'note', label: 'Sticky note', group: 'annotations' }
]

function FlowNode({ data, selected }) {
  return (
    <>
      <NodeResizer
        isVisible={Boolean(selected)}
        minWidth={data.kind === 'text' ? 70 : data.kind === 'note' ? 120 : 110}
        minHeight={data.kind === 'text' ? 30 : data.kind === 'note' ? 60 : 48}
        maxWidth={1200}
        maxHeight={900}
        color="#27877d"
        lineStyle={{ borderWidth: 1.5, borderStyle: 'solid' }}
        handleStyle={{ width: 9, height: 9, borderRadius: 2, background: '#ffffff', border: '1.5px solid #27877d' }}
      />
      <Handle type="target" position={Position.Top} className="flow-handle" />
      <div
        className={`custom-node node-${data.kind || 'process'}`}
        style={{ ...(data.style || {}), width: '100%', height: '100%', boxSizing: 'border-box' }}
      >
        <span style={{ color: data.style?.color, fontSize: data.style?.fontSize ? `${data.style.fontSize}px` : undefined, fontWeight: data.style?.fontWeight || undefined, textAlign: data.style?.textAlign || (data.kind === 'note' || data.kind === 'text' ? 'left' : 'center') }}>{data.label}</span>
      </div>
      <Handle type="source" position={Position.Bottom} className="flow-handle" />
    </>
  )
}

function FlowForgeCurvedEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  markerStart,
  markerEnd,
  style,
  label,
  selected
}) {
  // Keep a visible sideways bow even when the connected nodes are vertically aligned.
  const dx = targetX - sourceX
  const dy = targetY - sourceY
  const direction = dx === 0 ? 1 : Math.sign(dx)
  const bend = Math.max(52, Math.min(110, Math.abs(dx) * 0.35 + 24))
  const c1x = sourceX + direction * bend
  const c2x = targetX - direction * bend
  const c1y = sourceY + dy * 0.32
  const c2y = targetY - dy * 0.32
  const path = `M ${sourceX},${sourceY} C ${c1x},${c1y} ${c2x},${c2y} ${targetX},${targetY}`
  const labelX = (sourceX + targetX) / 2 + (direction * bend * 0.18)
  const labelY = (sourceY + targetY) / 2

  return (
    <BaseEdge
      id={id}
      path={path}
      markerStart={markerStart}
      markerEnd={markerEnd}
      style={style}
      interactionWidth={20}
      label={label}
      labelX={labelX}
      labelY={labelY}
      labelStyle={{ fill: '#192b3a', fontSize: 12 }}
      labelShowBg
      labelBgStyle={{ fill: '#fbfcfa' }}
      labelBgPadding={[5, 3]}
      labelBgBorderRadius={4}
    />
  )
}

const edgeTypes = { default: FlowForgeCurvedEdge }

function readDraft(key, field, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || 'null')
    return value?.[field] ?? fallback
  } catch {
    return fallback
  }
}

function makeSafeFilename(value) {
  return String(value || 'flowchart')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'flowchart'
}

export default function Editor() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [nodes, setNodes] = useNodesState(
    () => readDraft(
      'flowforge_generated',
      'nodes',
      readDraft('flowforge_draft', 'nodes', sampleNodes)
    )
  )

  const [edges, setEdges] = useEdgesState(
    () => readDraft(
      'flowforge_generated',
      'edges',
      readDraft('flowforge_draft', 'edges', sampleEdges)
    )
  )

  const [selected, setSelected] = useState(null)
  const [selectedEdges, setSelectedEdges] = useState([])
  const selectedCount = nodes.filter(node => node.selected).length
  const [canvasBackground, setCanvasBackground] = useState(() => readDraft('flowforge_generated', 'canvasBackground', readDraft('flowforge_draft', 'canvasBackground', '#fbfcfa')))
  const [title, setTitle] = useState(
    () => readDraft(
      'flowforge_generated',
      'title',
      readDraft('flowforge_draft', 'title', 'Untitled flowchart')
    )
  )
  const [loadingDiagram, setLoadingDiagram] = useState(Boolean(id))
  const [saving, setSaving] = useState(false)
  const [saveStatus, setSaveStatus] = useState('saved')
  const [sharing, setSharing] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [validationOpen, setValidationOpen] = useState(false)
  const [snapEnabled, setSnapEnabled] = useState(() => readDraft('flowforge_editor_preferences', 'snapEnabled', true))
  const [gridSpacing, setGridSpacing] = useState(() => readDraft('flowforge_editor_preferences', 'gridSpacing', 22))
  const [alignmentGuides, setAlignmentGuides] = useState([])
  const [layoutMode, setLayoutMode] = useState('horizontal')
  const [historyOpen, setHistoryOpen] = useState(false)
  const [versions, setVersions] = useState([])
  const [loadingVersions, setLoadingVersions] = useState(false)
  const [restoringVersionId, setRestoringVersionId] = useState(null)
  const [previewingVersion, setPreviewingVersion] = useState(null)
  const [suggestionsOpen, setSuggestionsOpen] = useState(false)
  const [suggestions, setSuggestions] = useState([])
  const [loadingSuggestions, setLoadingSuggestions] = useState(false)
  const [aiEditOpen, setAiEditOpen] = useState(false)
  const [aiEditInstruction, setAiEditInstruction] = useState('')
  const [aiEditLoading, setAiEditLoading] = useState(false)
  const [aiEditProposal, setAiEditProposal] = useState(null)
  const [mobilePanel, setMobilePanel] = useState('')
  const [shapeSearch, setShapeSearch] = useState('')
  const [canvasMode, setCanvasMode] = useState('select')
  const [inspectorTab, setInspectorTab] = useState('canvas')
  const [zoomLevel, setZoomLevel] = useState(100)
  const [commentsOpen, setCommentsOpen] = useState(false)
  const [comments, setComments] = useState([])
  const [commentDraft, setCommentDraft] = useState('')
  const [replyTo, setReplyTo] = useState(null)
  const [collaboratorEmail, setCollaboratorEmail] = useState('')
  const [collaborating, setCollaborating] = useState(false)
  const [liveStatus, setLiveStatus] = useState('connecting')
  const saveStatusRef = useRef(saveStatus)
  useEffect(() => { saveStatusRef.current = saveStatus }, [saveStatus])
  useEffect(() => {
    try {
      localStorage.setItem('flowforge_editor_preferences', JSON.stringify({ snapEnabled, gridSpacing }))
    } catch {
      // Preferences are optional; editing should continue if storage is unavailable.
    }
  }, [snapEnabled, gridSpacing])

  const loadComments = useCallback(async () => {
    if (!id) return
    try {
      const result = await request(`/workspace/diagrams/${id}/comments`)
      setComments(result.comments || [])
    } catch (error) { toast.error(error.message) }
  }, [id])

  useEffect(() => {
    if (!id) return undefined
    loadComments()
    let stream
    let active = true
    const apiBase = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/$/, '')
    request('/events/ticket').then(({ ticket }) => {
      if (!active) return
      stream = new EventSource(`${apiBase}/events?ticket=${encodeURIComponent(ticket)}`)
      stream.addEventListener('connected', () => setLiveStatus('live'))
      stream.onerror = () => setLiveStatus('reconnecting')
      stream.addEventListener('diagram.updated', event => {
        const update = JSON.parse(event.data || '{}')
        if (String(update.diagramId) !== String(id)) return
        if (saveStatusRef.current === 'saved' && Array.isArray(update.nodes) && Array.isArray(update.edges)) {
          setNodes(update.nodes)
          setEdges(update.edges)
          toast.info(`${update.actor || 'A collaborator'} updated this diagram.`)
        } else {
          toast.info('A collaborator saved changes. Save or reload to review the latest version.')
        }
      })
      stream.addEventListener('comment.created', event => {
        const update = JSON.parse(event.data || '{}')
        if (String(update.diagramId) === String(id)) loadComments()
      })
    }).catch(() => setLiveStatus('reconnecting'))
    return () => { active = false; stream?.close() }
  }, [id, loadComments, setNodes, setEdges])

  const submitComment = async event => {
    event.preventDefault()
    if (!commentDraft.trim() || !id) return
    try {
      await request(`/workspace/diagrams/${id}/comments`, { method: 'POST', body: JSON.stringify({ body: commentDraft, parentComment: replyTo?._id || null }) })
      setCommentDraft('')
      setReplyTo(null)
      loadComments()
      toast.success('Comment posted.')
    } catch (error) { toast.error(error.message) }
  }

  const toggleCommentResolved = async comment => {
    try {
      await request(`/workspace/diagrams/${id}/comments/${comment._id}`, { method: 'PATCH' })
      loadComments()
    } catch (error) { toast.error(error.message) }
  }

  const inviteCollaborator = async () => {
    if (!id) { toast.info('Save this diagram before inviting collaborators.'); return }
    if (!collaboratorEmail.trim()) return
    setCollaborating(true)
    try {
      await request(`/workspace/diagrams/${id}/collaborators`, { method: 'POST', body: JSON.stringify({ email: collaboratorEmail }) })
      setCollaboratorEmail('')
      toast.success('Collaborator invited. They can now open and edit this diagram.')
    } catch (error) { toast.error(error.message) }
    finally { setCollaborating(false) }
  }

  const previewBackupRef = useRef(null)
  const saveInFlightRef = useRef(false)
  const lastSavedSnapshotRef = useRef('')

  // Keep the latest canvas state available to history handlers without
  // relying on asynchronous React state updates.
  const nodesRef = useRef(nodes)
  const edgesRef = useRef(edges)
  const pastRef = useRef([])
  const futureRef = useRef([])
  const activeNodeDragsRef = useRef(new Set())
  const historyLimit = 100

  useEffect(() => {
    nodesRef.current = nodes
  }, [nodes])

  useEffect(() => {
    edgesRef.current = edges
  }, [edges])

  const rememberCurrentState = useCallback(() => {
    pastRef.current = [
      ...pastRef.current,
      {
        nodes: nodesRef.current,
        edges: edgesRef.current
      }
    ].slice(-historyLimit)

    futureRef.current = []
  }, [])

  const undo = useCallback(() => {
    if (pastRef.current.length === 0) return

    futureRef.current = [
      ...futureRef.current,
      {
        nodes: nodesRef.current,
        edges: edgesRef.current
      }
    ]

    const previous = pastRef.current[pastRef.current.length - 1]
    pastRef.current = pastRef.current.slice(0, -1)

    nodesRef.current = previous.nodes
    edgesRef.current = previous.edges
    const previousCanvas = previous.nodes.find(node => node.data?.canvasBackground)?.data.canvasBackground
    if (previousCanvas) setCanvasBackground(previousCanvas)
    setNodes(previous.nodes)
    setEdges(previous.edges)
    setSelected(null)
  }, [setEdges, setNodes])

  const redo = useCallback(() => {
    if (futureRef.current.length === 0) return

    pastRef.current = [
      ...pastRef.current,
      {
        nodes: nodesRef.current,
        edges: edgesRef.current
      }
    ].slice(-historyLimit)

    const next = futureRef.current[futureRef.current.length - 1]
    futureRef.current = futureRef.current.slice(0, -1)

    nodesRef.current = next.nodes
    edgesRef.current = next.edges
    const nextCanvas = next.nodes.find(node => node.data?.canvasBackground)?.data.canvasBackground
    if (nextCanvas) setCanvasBackground(nextCanvas)
    setNodes(next.nodes)
    setEdges(next.edges)
    setSelected(null)
  }, [setEdges, setNodes])

  const handleNodesChange = useCallback(changes => {
    let shouldRemember = false

    changes.forEach(change => {
      if (change.type === 'position') {
        if (change.dragging === true) {
          if (!activeNodeDragsRef.current.has(change.id)) {
            activeNodeDragsRef.current.add(change.id)
            shouldRemember = true
          }
        } else {
          if (change.dragging === false) {
            activeNodeDragsRef.current.delete(change.id)
          }
          // Position changes not associated with an active drag (for example,
          // keyboard or programmatic movement) are individual history actions.
          if (change.dragging !== false) shouldRemember = true
        }
      } else if (['add', 'remove', 'replace'].includes(change.type)) {
        shouldRemember = true
      }
    })

    if (shouldRemember) rememberCurrentState()

    setNodes(current => {
      const next = applyNodeChanges(changes, current)
      nodesRef.current = next
      return next
    })
  }, [rememberCurrentState, setNodes])

  const handleNodeDrag = useCallback((_, draggedNode) => {
    if (!draggedNode || previewingVersion) {
      setAlignmentGuides([])
      return
    }

    const width = draggedNode.measured?.width || draggedNode.width || 150
    const height = draggedNode.measured?.height || draggedNode.height || 60
    const left = draggedNode.position.x
    const top = draggedNode.position.y
    const right = left + width
    const bottom = top + height
    const centerX = left + width / 2
    const centerY = top + height / 2
    const tolerance = 6
    const guides = []

    nodesRef.current.forEach(other => {
      if (other.id === draggedNode.id) return
      const otherWidth = other.measured?.width || other.width || 150
      const otherHeight = other.measured?.height || other.height || 60
      const otherLeft = other.position.x
      const otherTop = other.position.y
      const otherRight = otherLeft + otherWidth
      const otherBottom = otherTop + otherHeight
      const otherCenterX = otherLeft + otherWidth / 2
      const otherCenterY = otherTop + otherHeight / 2
      const verticalMatches = [
        [left, otherLeft],
        [centerX, otherCenterX],
        [right, otherRight]
      ]
      const horizontalMatches = [
        [top, otherTop],
        [centerY, otherCenterY],
        [bottom, otherBottom]
      ]

      verticalMatches.forEach(([x, otherX]) => {
        if (Math.abs(x - otherX) <= tolerance) {
          guides.push({ type: 'vertical', position: (x + otherX) / 2, start: Math.min(top, otherTop) - 24, end: Math.max(bottom, otherBottom) + 24 })
        }
      })
      horizontalMatches.forEach(([y, otherY]) => {
        if (Math.abs(y - otherY) <= tolerance) {
          guides.push({ type: 'horizontal', position: (y + otherY) / 2, start: Math.min(left, otherLeft) - 24, end: Math.max(right, otherRight) + 24 })
        }
      })
    })

    const uniqueGuides = guides.filter((guide, index, list) =>
      list.findIndex(item => item.type === guide.type && Math.abs(item.position - guide.position) < 1) === index
    )
    setAlignmentGuides(uniqueGuides)
  }, [previewingVersion])

  const clearAlignmentGuides = useCallback(() => setAlignmentGuides([]), [])

  const handleEdgesChange = useCallback(changes => {
    const shouldRemember = changes.some(change =>
      ['add', 'remove', 'replace'].includes(change.type)
    )

    if (shouldRemember) rememberCurrentState()

    setEdges(current => {
      const next = applyEdgeChanges(changes, current)
      edgesRef.current = next
      return next
    })
  }, [rememberCurrentState, setEdges])

  const updateSelectedEdges = useCallback((field, value) => {
    if (previewingVersion || selectedEdges.length === 0) return
    rememberCurrentState()
    const selectedIds = new Set(selectedEdges.map(edge => edge.id))
    const next = edgesRef.current.map(edge => {
      if (!selectedIds.has(edge.id)) return edge
      if (field === 'style') {
        return { ...edge, style: { ...(edge.style || {}), ...value } }
      }
      if (field === 'markerStart' || field === 'markerEnd') {
        return { ...edge, [field]: value ? { type: value, color: edge.style?.stroke || '#287c78' } : undefined }
      }
      return { ...edge, [field]: value }
    })
    edgesRef.current = next
    setEdges(next)
    setSelectedEdges(next.filter(edge => selectedIds.has(edge.id)))
  }, [previewingVersion, rememberCurrentState, selectedEdges, setEdges])

  // Resolve the selected connector from the latest edges state instead of keeping a
  // stale edge object from React Flow selection events. This keeps the Properties
  // dropdown synchronized immediately after changing connector type.
  const selectedEdge = edges.find(edge => selectedEdges.some(item => item.id === edge.id)) || null

  const validationFindings = useMemo(() => {
    const findings = []
    const currentNodes = nodes || []
    const currentEdges = edges || []
    const ids = new Set(currentNodes.map(node => node.id))
    const incoming = new Map(currentNodes.map(node => [node.id, 0]))
    const outgoing = new Map(currentNodes.map(node => [node.id, 0]))

    if (currentNodes.length === 0) {
      findings.push({ id: 'empty', severity: 'warning', message: 'This diagram has no nodes yet.' })
      return findings
    }

    currentEdges.forEach(edge => {
      if (!ids.has(edge.source) || !ids.has(edge.target)) {
        findings.push({ id: `edge-${edge.id}`, severity: 'error', message: 'A connector points to a missing node.', edgeId: edge.id })
        return
      }
      outgoing.set(edge.source, (outgoing.get(edge.source) || 0) + 1)
      incoming.set(edge.target, (incoming.get(edge.target) || 0) + 1)
    })

    const starts = currentNodes.filter(node => node.data?.kind === 'start')
    const ends = currentNodes.filter(node => node.data?.kind === 'end')
    if (!starts.length) findings.push({ id: 'no-start', severity: 'warning', message: 'No Start node was found.' })
    if (!ends.length) findings.push({ id: 'no-end', severity: 'warning', message: 'No End node was found.' })

    currentNodes.forEach(node => {
      const label = String(node.data?.label || '').trim()
      if (!label) findings.push({ id: `label-${node.id}`, severity: 'warning', message: 'Node has no label.', nodeId: node.id })
      if ((incoming.get(node.id) || 0) === 0 && (outgoing.get(node.id) || 0) === 0 && currentNodes.length > 1) {
        findings.push({ id: `isolated-${node.id}`, severity: 'warning', message: `“${label || 'Unnamed node'}” is not connected.`, nodeId: node.id })
      }
      if (node.data?.kind === 'decision' && (outgoing.get(node.id) || 0) < 2) {
        findings.push({ id: `decision-${node.id}`, severity: 'warning', message: `Decision “${label || 'Unnamed'}” has fewer than two outgoing paths.`, nodeId: node.id })
      }
    })
    return findings
  }, [nodes, edges])

  const focusValidationFinding = finding => {
    if (finding.nodeId) {
      const nextNodes = nodesRef.current.map(node => ({ ...node, selected: node.id === finding.nodeId }))
      nodesRef.current = nextNodes
      setNodes(nextNodes)
      const target = nextNodes.find(node => node.id === finding.nodeId)
      setSelected(target || null)
      setSelectedEdges([])
    } else if (finding.edgeId) {
      const nextEdges = edgesRef.current.map(edge => ({ ...edge, selected: edge.id === finding.edgeId }))
      edgesRef.current = nextEdges
      setEdges(nextEdges)
      setSelectedEdges(nextEdges.filter(edge => edge.id === finding.edgeId))
      setSelected(null)
    }
    setValidationOpen(false)
  }

  const nodeTypes = useMemo(
    () => ({ default: FlowNode, input: FlowNode, output: FlowNode }),
    []
  )

  const filteredShapes = useMemo(() => {
    const term = shapeSearch.trim().toLowerCase()
    return shapes.filter(shape => !term || shape.label.toLowerCase().includes(term))
  }, [shapeSearch])
  const flowchartShapes = filteredShapes.filter(shape => shape.group === 'flowchart')
  const annotationShapes = filteredShapes.filter(shape => shape.group === 'annotations')

  // When an existing diagram ID is in the URL, always load that diagram
  // from the backend instead of showing a previous browser draft.
  useEffect(() => {
    if (!id) {
      setLoadingDiagram(false)
      return undefined
    }

    let active = true

    async function loadDiagram() {
      setLoadingDiagram(true)

      try {
        const result = await request(`/diagrams/${id}`)
        if (!active) return

        const diagram = result.diagram
        if (!diagram) throw new Error('The requested diagram was not found.')

        const loadedNodes = Array.isArray(diagram.nodes) ? diagram.nodes : []
        const loadedEdges = Array.isArray(diagram.edges) ? diagram.edges : []
        const loadedCanvasBackground = loadedNodes.find(node => node.data?.canvasBackground)?.data.canvasBackground || '#fbfcfa'
        setCanvasBackground(loadedCanvasBackground)

        setTitle(diagram.title || 'Untitled flowchart')
        nodesRef.current = loadedNodes
        edgesRef.current = loadedEdges
        lastSavedSnapshotRef.current = JSON.stringify({
          title: diagram.title || 'Untitled flowchart',
          nodes: loadedNodes,
          edges: loadedEdges
        })
        setSaveStatus('saved')
        setNodes(loadedNodes)
        setEdges(loadedEdges)
        pastRef.current = []
        futureRef.current = []
        setSelected(null)
      } catch (error) {
        if (active) {
          toast.error(error.message || 'Unable to open this diagram.')
          navigate('/app/diagrams', { replace: true })
        }
      } finally {
        if (active) setLoadingDiagram(false)
      }
    }

    loadDiagram()

    return () => {
      active = false
    }
  }, [id, navigate, setEdges, setNodes])



  const onConnect = useCallback(
    params => {
      rememberCurrentState()
      setEdges(current => {
        const next = addEdge({ ...params, animated: false }, current)
        edgesRef.current = next
        return next
      })
    },
    [rememberCurrentState, setEdges]
  )

  const addNode = kind => {
    const nodeId = `${kind}-${Date.now()}`
    const shape = shapes.find(item => item.kind === kind)

    rememberCurrentState()
    setNodes(current => {
      const next = [
        ...current,
        {
          id: nodeId,
          position: {
            x: 260 + Math.random() * 100,
            y: 80 + current.length * 45
          },
          data: {
            label: shape?.label || 'New step',
            kind
          }
        }
      ]
      nodesRef.current = next
      return next
    })

    toast.success('Shape added to canvas')
  }

  // Arrange nodes using selectable graph layouts while preserving node data and all edges.
  // Cyclic edges are retained; the breadth-first pass uses them only for connectivity.
  const autoArrangeNodes = () => {
    const currentNodes = nodesRef.current
    const currentEdges = edgesRef.current

    if (previewingVersion) return
    if (currentNodes.length < 2) {
      toast.info('Add at least two shapes to arrange the diagram.')
      return
    }

    const nodeIds = new Set(currentNodes.map(node => node.id))
    const incoming = new Map(currentNodes.map(node => [node.id, 0]))
    const outgoing = new Map(currentNodes.map(node => [node.id, []]))
    currentEdges.forEach(edge => {
      if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) return
      outgoing.get(edge.source).push(edge.target)
      incoming.set(edge.target, incoming.get(edge.target) + 1)
    })

    const depth = new Map()
    const queue = currentNodes.filter(node => incoming.get(node.id) === 0).map(node => node.id)
    if (!queue.length) queue.push(currentNodes[0].id)
    queue.forEach(id => depth.set(id, 0))

    for (let index = 0; index < queue.length; index += 1) {
      const sourceId = queue[index]
      outgoing.get(sourceId).forEach(targetId => {
        if (depth.has(targetId)) return
        depth.set(targetId, depth.get(sourceId) + 1)
        queue.push(targetId)
      })
    }

    // Put disconnected or cycle-only nodes in subsequent layers instead of dropping them.
    let fallbackDepth = Math.max(0, ...depth.values()) + 1
    currentNodes.forEach(node => {
      if (!depth.has(node.id)) {
        depth.set(node.id, fallbackDepth)
        fallbackDepth += 1
      }
    })

    const layers = new Map()
    currentNodes.forEach(node => {
      const level = depth.get(node.id)
      if (!layers.has(level)) layers.set(level, [])
      layers.get(level).push(node)
    })

    const compact = layoutMode === 'compact'
    const horizontalGap = compact ? 205 : 285
    const verticalGap = compact ? 112 : 155
    const isHorizontal = layoutMode === 'horizontal'
    const isTree = layoutMode === 'tree'
    const maxLayerCount = Math.max(1, ...Array.from(layers.values(), items => items.length))
    const arranged = currentNodes.map(node => {
      const level = depth.get(node.id)
      const layerNodes = layers.get(level)
      const index = layerNodes.findIndex(item => item.id === node.id)
      const spread = (layerNodes.length - 1) * horizontalGap
      let x = Math.max(40, 520 - spread / 2 + index * horizontalGap)
      let y = 70 + level * verticalGap

      // Tree mode keeps branch siblings close while centering each layer as a whole.
      if (isTree) {
        const siblingGap = compact ? 190 : 250
        const siblingSpread = (layerNodes.length - 1) * siblingGap
        x = Math.max(40, 520 - siblingSpread / 2 + index * siblingGap)
        y = 70 + level * (compact ? 125 : 175)
      }
      if (isHorizontal) {
        const layerSpread = (layerNodes.length - 1) * verticalGap
        x = 70 + level * horizontalGap
        y = Math.max(50, 420 - layerSpread / 2 + index * verticalGap)
      }
      return { ...node, position: { x, y } }
    })

    rememberCurrentState()
    nodesRef.current = arranged
    setNodes(arranged)
    setSelected(null)
    toast.success(`${layoutMode.charAt(0).toUpperCase() + layoutMode.slice(1)} layout applied. Review and save your diagram.`)
  }

  // Multi-select editing helpers. Group membership is stored on nodes so it
  // survives save/reload; React Flow moves selected group members together.
  const alignSelectedNodes = mode => {
    if (previewingVersion) return
    const current = nodesRef.current
    const chosen = current.filter(node => node.selected)
    if (chosen.length < 2) return
    rememberCurrentState()
    const left = Math.min(...chosen.map(node => node.position.x))
    const right = Math.max(...chosen.map(node => node.position.x + (node.measured?.width || 160)))
    const top = Math.min(...chosen.map(node => node.position.y))
    const bottom = Math.max(...chosen.map(node => node.position.y + (node.measured?.height || 64)))
    const centerX = (left + right) / 2
    const centerY = (top + bottom) / 2
    const chosenIds = new Set(chosen.map(node => node.id))
    const next = current.map(node => {
      if (!chosenIds.has(node.id)) return node
      const width = node.measured?.width || 160
      const height = node.measured?.height || 64
      let x = node.position.x
      let y = node.position.y
      if (mode === 'left') x = left
      if (mode === 'center-h') x = centerX - width / 2
      if (mode === 'right') x = right - width
      if (mode === 'top') y = top
      if (mode === 'center-v') y = centerY - height / 2
      if (mode === 'bottom') y = bottom - height
      return { ...node, position: { x, y } }
    })
    nodesRef.current = next
    setNodes(next)
    toast.success('Selected nodes aligned.')
  }

  const distributeSelectedNodes = axis => {
    if (previewingVersion) return
    const current = nodesRef.current
    const chosen = current.filter(node => node.selected).slice().sort((a, b) =>
      axis === 'horizontal' ? a.position.x - b.position.x : a.position.y - b.position.y
    )
    if (chosen.length < 3) {
      toast.info('Select at least three nodes to distribute evenly.')
      return
    }
    rememberCurrentState()
    const first = chosen[0]
    const last = chosen[chosen.length - 1]
    const start = axis === 'horizontal' ? first.position.x : first.position.y
    const end = axis === 'horizontal' ? last.position.x : last.position.y
    const step = (end - start) / (chosen.length - 1)
    const positions = new Map(chosen.map((node, index) => [node.id, axis === 'horizontal'
      ? { x: start + step * index, y: node.position.y }
      : { x: node.position.x, y: start + step * index }
    ]))
    const next = current.map(node => positions.has(node.id) ? { ...node, position: positions.get(node.id) } : node)
    nodesRef.current = next
    setNodes(next)
    toast.success('Selected nodes distributed evenly.')
  }

  const groupSelectedNodes = () => {
    const chosen = nodesRef.current.filter(node => node.selected)
    if (chosen.length < 2 || previewingVersion) return
    rememberCurrentState()
    const groupId = `group-${Date.now()}`
    const ids = new Set(chosen.map(node => node.id))
    const next = nodesRef.current.map(node => ids.has(node.id)
      ? { ...node, data: { ...node.data, flowforgeGroupId: groupId } }
      : node
    )
    nodesRef.current = next
    setNodes(next)
    toast.success(`${chosen.length} nodes grouped. Select any member to select the group.`)
  }

  const ungroupSelectedNodes = () => {
    const chosen = nodesRef.current.filter(node => node.selected)
    const groupIds = new Set(chosen.map(node => node.data?.flowforgeGroupId).filter(Boolean))
    if (!groupIds.size || previewingVersion) return
    rememberCurrentState()
    const next = nodesRef.current.map(node => groupIds.has(node.data?.flowforgeGroupId)
      ? { ...node, data: { ...node.data, flowforgeGroupId: undefined } }
      : node
    )
    nodesRef.current = next
    setNodes(next.map(node => ({ ...node, selected: false })))
    toast.success('Group separated.')
  }

  const updateLabel = value => {
    if (!selected) return

    const currentNode = nodesRef.current.find(node => node.id === selected.id)
    if (currentNode?.data?.label === value) return

    rememberCurrentState()
    setNodes(current => {
      const next = current.map(node =>
        node.id === selected.id
          ? { ...node, data: { ...node.data, label: value } }
          : node
      )
      nodesRef.current = next
      return next
    })

    setSelected(current =>
      current
        ? { ...current, data: { ...current.data, label: value } }
        : current
    )
  }

  const updateNodeStyle = (property, value) => {
    if (!selected || previewingVersion) return
    rememberCurrentState()
    const current = nodesRef.current
    const next = current.map(node => {
      if (node.id !== selected.id) return node
      const style = { ...(node.data?.style || {}), [property]: value }
      return { ...node, data: { ...node.data, style, canvasBackground } }
    })
    nodesRef.current = next
    setNodes(next)
    const updated = next.find(node => node.id === selected.id)
    setSelected(updated || null)
  }

  const updateNodeGeometry = (field, value) => {
    if (!selected || previewingVersion) return
    const numeric = Number(value)
    if (!Number.isFinite(numeric)) return
    rememberCurrentState()
    const next = nodesRef.current.map(node => {
      if (node.id !== selected.id) return node
      if (field === 'x' || field === 'y') {
        return { ...node, position: { ...node.position, [field]: numeric } }
      }
      const style = { ...(node.data?.style || {}), [field]: Math.max(40, Math.min(1200, numeric)) }
      return { ...node, style: { ...(node.style || {}), [field]: numeric }, data: { ...node.data, style } }
    })
    nodesRef.current = next
    setNodes(next)
    setSelected(next.find(node => node.id === selected.id) || null)
  }

  const updateCanvasBackground = value => {
    if (previewingVersion) return
    rememberCurrentState()
    setCanvasBackground(value)
    const next = nodesRef.current.map(node => ({
      ...node,
      data: { ...node.data, canvasBackground: value }
    }))
    nodesRef.current = next
    setNodes(next)
    if (selected) {
      const updated = next.find(node => node.id === selected.id)
      setSelected(updated || null)
    }
  }

  const saveDiagram = async ({ silent = false } = {}) => {
    const currentTitle = title.trim()
    if (!currentTitle) {
      if (!silent) toast.error('Please enter a diagram title before saving.')
      return null
    }

    if (saveInFlightRef.current) return null

    const currentNodes = nodesRef.current.map(node => ({
      ...node,
      data: { ...node.data, canvasBackground }
    }))
    const currentEdges = edgesRef.current
    const draft = { title: currentTitle, nodes: currentNodes, edges: currentEdges }
    const snapshot = JSON.stringify(draft)

    if (snapshot === lastSavedSnapshotRef.current) {
      setSaveStatus('saved')
      return null
    }

    saveInFlightRef.current = true
    setSaving(true)
    setSaveStatus('saving')
    localStorage.setItem('flowforge_draft', JSON.stringify(draft))

    try {
      const result = await request(id ? `/diagrams/${id}` : '/diagrams', {
        method: id ? 'PUT' : 'POST',
        body: JSON.stringify(draft)
      })

      lastSavedSnapshotRef.current = snapshot
      setSaveStatus('saved')
      if (!silent) toast.success(id ? 'Diagram updated successfully.' : 'Diagram saved to your workspace.')

      if (!id && result.diagram?._id) {
        localStorage.removeItem('flowforge_generated')
        navigate(`/app/editor/${result.diagram._id}`, { replace: true })
      }

      return result.diagram || null
    } catch (error) {
      setSaveStatus('error')
      if (!silent) toast.error(error.message || 'Unable to save this diagram to your workspace.')
      return null
    } finally {
      saveInFlightRef.current = false
      setSaving(false)
    }
  }


  const duplicateSelectedNode = useCallback(() => {
    if (!selected || previewingVersion) return
    const source = nodesRef.current.find(node => node.id === selected.id)
    if (!source) return
    rememberCurrentState()
    const newId = `${source.id}-copy-${Date.now()}`
    const duplicate = {
      ...source,
      id: newId,
      position: { x: (source.position?.x || 0) + 45, y: (source.position?.y || 0) + 45 },
      selected: true,
      data: { ...source.data, label: `${source.data?.label || 'Step'} (copy)` }
    }
    const next = [...nodesRef.current.map(node => ({ ...node, selected: false })), duplicate]
    nodesRef.current = next
    setNodes(next)
    setSelected(duplicate)
    toast.success('Node duplicated')
  }, [selected, previewingVersion, rememberCurrentState, setNodes])

  const deleteSelectedNode = useCallback(() => {
    if (!selected || previewingVersion) return
    rememberCurrentState()
    const nextNodes = nodesRef.current.filter(node => node.id !== selected.id)
    const nextEdges = edgesRef.current.filter(edge => edge.source !== selected.id && edge.target !== selected.id)
    nodesRef.current = nextNodes
    edgesRef.current = nextEdges
    setNodes(nextNodes)
    setEdges(nextEdges)
    setSelected(null)
    toast.success('Node deleted')
  }, [selected, previewingVersion, rememberCurrentState, setNodes, setEdges])

  useEffect(() => {
    const handleKeyboard = event => {
      const target = event.target
      const isTyping = target instanceof HTMLElement && (
        target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
      )
      const modifier = event.ctrlKey || event.metaKey
      const key = event.key.toLowerCase()

      if (modifier && key === 's') {
        event.preventDefault()
        if (!previewingVersion) saveDiagram()
        return
      }
      if (isTyping) return

      if (modifier && key === 'z' && !event.shiftKey) {
        event.preventDefault(); undo()
      } else if (modifier && (key === 'y' || (key === 'z' && event.shiftKey))) {
        event.preventDefault(); redo()
      } else if (modifier && key === 'd') {
        event.preventDefault(); duplicateSelectedNode()
      } else if (!modifier && !event.altKey && (key === 'delete' || key === 'backspace')) {
        if (selected && !previewingVersion) { event.preventDefault(); deleteSelectedNode() }
      } else if (!modifier && !event.altKey && key === '?') {
        event.preventDefault(); setShortcutsOpen(true)
      }
    }
    window.addEventListener('keydown', handleKeyboard)
    return () => window.removeEventListener('keydown', handleKeyboard)
  }, [saveDiagram, undo, redo, duplicateSelectedNode, deleteSelectedNode, selected, previewingVersion])

  // Debounced cloud autosave: wait until the user pauses editing before
  // sending a single update. The snapshot check prevents redundant writes.
  useEffect(() => {
    if (loadingDiagram || previewingVersion || sharing || aiEditLoading) return undefined

    const currentTitle = title.trim()
    if (!currentTitle) return undefined

    const snapshot = JSON.stringify({
      title: currentTitle,
      nodes: nodes.map(node => ({
        ...node,
        data: { ...node.data, canvasBackground }
      })),
      edges
    })

    if (!lastSavedSnapshotRef.current) {
      // For a new diagram, establish the initial browser draft as the baseline;
      // the first actual edit will trigger cloud autosave.
      lastSavedSnapshotRef.current = snapshot
      return undefined
    }
    if (snapshot === lastSavedSnapshotRef.current) return undefined

    setSaveStatus('unsaved')
    const timer = window.setTimeout(() => {
      if (!saveInFlightRef.current) saveDiagram({ silent: true })
    }, 1800)

    return () => window.clearTimeout(timer)
  }, [nodes, edges, title, canvasBackground, loadingDiagram, previewingVersion, sharing, aiEditLoading, id])

  const shareDiagram = async () => {
    setSharing(true)

    try {
      let diagramId = id

      // A new diagram must be saved first so the backend can create
      // a persistent sharing token for it.
      if (!diagramId) {
        const savedDiagram = await saveDiagram()
        diagramId = savedDiagram?._id
      }

      if (!diagramId) return

      const result = await request(`/diagrams/${diagramId}/share`, {
        method: 'POST'
      })

      if (!result.shareUrl) {
        throw new Error('The server did not return a sharing link.')
      }

      try {
        await navigator.clipboard.writeText(result.shareUrl)
        toast.success('Sharing link copied to clipboard.')
      } catch {
        window.prompt('Copy this sharing link:', result.shareUrl)
      }
    } catch (error) {
      toast.error(error.message || 'Unable to create a sharing link.')
    } finally {
      setSharing(false)
    }
  }

  const loadVersions = async () => {
    if (!id) {
      toast.info('Save this diagram first to create version history.')
      return
    }

    setHistoryOpen(true)
    setLoadingVersions(true)

    try {
      const result = await request(`/diagrams/${id}/versions`)
      setVersions(Array.isArray(result.versions) ? result.versions : [])
    } catch (error) {
      toast.error(error.message || 'Unable to load version history.')
    } finally {
      setLoadingVersions(false)
    }
  }

  const startVersionPreview = version => {
    if (previewingVersion) {
      toast.info('Exit the current preview before selecting another version.')
      return
    }

    previewBackupRef.current = {
      nodes: nodesRef.current,
      edges: edgesRef.current
    }

    const previewNodes = Array.isArray(version.nodes) ? version.nodes : []
    const previewEdges = Array.isArray(version.edges) ? version.edges : []

    nodesRef.current = previewNodes
    edgesRef.current = previewEdges
    setNodes(previewNodes)
    setEdges(previewEdges)
    setSelected(null)
    setPreviewingVersion(version)
    setHistoryOpen(false)
    toast.info('Previewing an older version. Your saved diagram has not changed.')
  }

  const exitVersionPreview = () => {
    const backup = previewBackupRef.current
    if (backup) {
      nodesRef.current = backup.nodes
      edgesRef.current = backup.edges
      setNodes(backup.nodes)
      setEdges(backup.edges)
    }

    previewBackupRef.current = null
    setPreviewingVersion(null)
  }

  const restoreVersion = async version => {
    if (!id || !version?._id) return

    const confirmed = window.confirm(
      'Restore this version? Your current diagram will be saved in version history before restoring.'
    )
    if (!confirmed) return

    setRestoringVersionId(version._id)

    try {
      const result = await request(`/diagrams/${id}/versions/${version._id}/restore`, {
        method: 'POST'
      })

      const restored = result.diagram
      if (!restored) throw new Error('The server did not return the restored diagram.')

      const restoredNodes = Array.isArray(restored.nodes) ? restored.nodes : []
      const restoredEdges = Array.isArray(restored.edges) ? restored.edges : []

      nodesRef.current = restoredNodes
      edgesRef.current = restoredEdges
      setNodes(restoredNodes)
      setEdges(restoredEdges)
      setTitle(restored.title || title)
      pastRef.current = []
      futureRef.current = []
      activeNodeDragsRef.current.clear()
      previewBackupRef.current = null
      setPreviewingVersion(null)
      setHistoryOpen(false)
      setVersions(
        Array.isArray(restored.versions)
          ? [...restored.versions].sort(
              (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
            )
          : versions
      )

      toast.success('Previous version restored successfully.')
    } catch (error) {
      toast.error(error.message || 'Unable to restore this version.')
    } finally {
      setRestoringVersionId(null)
    }
  }

  const getAiSuggestions = async () => {
    if (previewingVersion) return
    if (!nodesRef.current.length) {
      toast.info('Add or generate some flowchart steps first.')
      return
    }

    setSuggestionsOpen(true)
    setLoadingSuggestions(true)
    setSuggestions([])

    try {
      const result = await request('/diagrams/suggestions', {
        method: 'POST',
        body: JSON.stringify({
          title,
          nodes: nodesRef.current,
          edges: edgesRef.current
        })
      })
      const items = Array.isArray(result.suggestions) ? result.suggestions : []
      setSuggestions(items)
      if (!items.length) toast.success('The AI review found no clear improvements.')
    } catch (error) {
      toast.error(error.message || 'Unable to analyse this diagram right now.')
    } finally {
      setLoadingSuggestions(false)
    }
  }


  const requestAiEdit = async event => {
    event?.preventDefault?.()
    const instruction = aiEditInstruction.trim()
    if (previewingVersion || aiEditLoading) return
    if (instruction.length < 5) {
      toast.info('Describe the change you want in at least 5 characters.')
      return
    }
    if (!nodesRef.current.length) {
      toast.info('Add or generate some flowchart steps first.')
      return
    }
    setAiEditLoading(true)
    setAiEditProposal(null)
    try {
      const result = await request('/diagrams/edit', {
        method: 'POST',
        body: JSON.stringify({ title, instruction, nodes: nodesRef.current, edges: edgesRef.current })
      })
      const operations = Array.isArray(result.operations) ? result.operations : []
      setAiEditProposal({ summary: result.summary || '', operations })
      if (!operations.length) toast.info('The AI could not prepare a safe change. Try a more specific instruction.')
    } catch (error) {
      toast.error(error.message || 'Unable to prepare AI edits right now.')
    } finally {
      setAiEditLoading(false)
    }
  }

  const applyAiEditProposal = () => {
    const operations = aiEditProposal?.operations || []
    if (!operations.length || previewingVersion) return
    let nextNodes = [...nodesRef.current]
    let nextEdges = [...edgesRef.current]
    let nextTitle = title
    let applied = 0
    const edgeId = () => `ai-edit-edge-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`

    for (const operation of operations) {
      const action = operation.action || {}
      if (action.type === 'add_node') {
        const source = nextNodes.find(node => node.id === action.connectFrom)
        const target = action.connectTo ? nextNodes.find(node => node.id === action.connectTo) : null
        if (!source || (action.connectTo && !target) || nextNodes.some(node => node.id === action.node?.id)) continue
        const kind = ['start', 'end', 'process', 'decision', 'input'].includes(action.node?.kind) ? action.node.kind : 'process'
        const position = source.position || { x: 200, y: 120 }
        const newNode = {
          id: String(action.node.id),
          type: kind === 'start' ? 'input' : kind === 'end' ? 'output' : 'default',
          position: { x: Number(position.x || 0) + 230, y: Number(position.y || 0) + 110 },
          data: { label: String(action.node.label || 'New step'), kind }
        }
        nextNodes.push(newNode)
        nextEdges.push({ id: edgeId(), source: source.id, target: newNode.id, label: action.edgeLabel || undefined })
        if (target) nextEdges.push({ id: edgeId(), source: newNode.id, target: target.id })
        applied += 1
      } else if (action.type === 'add_edge') {
        const exists = nextNodes.some(node => node.id === action.source) && nextNodes.some(node => node.id === action.target)
        const duplicate = nextEdges.some(edge => edge.source === action.source && edge.target === action.target)
        if (!exists || duplicate) continue
        nextEdges.push({ id: edgeId(), source: action.source, target: action.target, label: action.label || undefined })
        applied += 1
      } else if (action.type === 'rename_node') {
        if (!nextNodes.some(node => node.id === action.nodeId)) continue
        nextNodes = nextNodes.map(node => node.id === action.nodeId ? { ...node, data: { ...node.data, label: action.label } } : node)
        applied += 1
      } else if (action.type === 'delete_node') {
        if (!nextNodes.some(node => node.id === action.nodeId) || nextNodes.length <= 1) continue
        nextNodes = nextNodes.filter(node => node.id !== action.nodeId)
        nextEdges = nextEdges.filter(edge => edge.source !== action.nodeId && edge.target !== action.nodeId)
        applied += 1
      } else if (action.type === 'delete_edge') {
        const before = nextEdges.length
        nextEdges = nextEdges.filter(edge => edge.id !== action.edgeId)
        if (nextEdges.length !== before) applied += 1
      } else if (action.type === 'move_node') {
        if (!nextNodes.some(node => node.id === action.nodeId)) continue
        nextNodes = nextNodes.map(node => node.id === action.nodeId ? { ...node, position: { x: action.x, y: action.y } } : node)
        applied += 1
      } else if (action.type === 'change_title') {
        nextTitle = action.title
        applied += 1
      }
    }

    if (!applied) {
      toast.error('These proposed changes no longer match the current diagram. Generate them again.')
      return
    }
    rememberCurrentState()
    nodesRef.current = nextNodes
    edgesRef.current = nextEdges
    setNodes(nextNodes)
    setEdges(nextEdges)
    setTitle(nextTitle)
    setSelected(null)
    setAiEditProposal(null)
    setAiEditInstruction('')
    toast.success(`${applied} AI change${applied === 1 ? '' : 's'} applied. Review the canvas and save when ready.`)
  }

  const applyAiSuggestion = suggestion => {
    if (!suggestion?.action || previewingVersion) return
    const action = suggestion.action
    const currentNodes = nodesRef.current
    const currentEdges = edgesRef.current
    let nextNodes = currentNodes
    let nextEdges = currentEdges

    if (action.type === 'add_node') {
      const source = currentNodes.find(node => node.id === action.connectFrom)
      const node = action.node
      if (!source || !node?.id || currentNodes.some(item => item.id === node.id)) {
        toast.error('This suggestion no longer matches the current diagram. Analyse it again.')
        return
      }
      const safeKind = ['start', 'end', 'process', 'decision', 'input'].includes(node.kind) ? node.kind : 'process'
      const newNode = {
        id: String(node.id).slice(0, 60),
        type: safeKind === 'start' ? 'input' : safeKind === 'end' ? 'output' : 'default',
        position: {
          x: Number.isFinite(Number(source.position?.x)) ? Number(source.position.x) + 260 : 520,
          y: Number.isFinite(Number(source.position?.y)) ? Number(source.position.y) + 145 : 220
        },
        data: { label: String(node.label || 'Suggested step').slice(0, 120), kind: safeKind }
      }
      nextNodes = [...currentNodes, newNode]
      nextEdges = [...currentEdges, {
        id: `ai-edge-${Date.now()}`,
        source: source.id,
        target: newNode.id,
        label: String(action.edgeLabel || '').slice(0, 40) || undefined
      }]
    } else if (action.type === 'add_edge') {
      const sourceExists = currentNodes.some(node => node.id === action.source)
      const targetExists = currentNodes.some(node => node.id === action.target)
      if (!sourceExists || !targetExists || currentEdges.some(edge => edge.source === action.source && edge.target === action.target)) {
        toast.error('This connector suggestion is no longer applicable. Analyse the diagram again.')
        return
      }
      nextEdges = [...currentEdges, {
        id: `ai-edge-${Date.now()}`,
        source: action.source,
        target: action.target,
        label: String(action.label || '').slice(0, 40) || undefined
      }]
    } else if (action.type === 'rename_node') {
      const target = currentNodes.find(node => node.id === action.nodeId)
      if (!target) {
        toast.error('The suggested element is no longer in this diagram.')
        return
      }
      nextNodes = currentNodes.map(node => node.id === action.nodeId
        ? { ...node, data: { ...node.data, label: String(action.label || node.data?.label || '').slice(0, 120) } }
        : node)
    } else {
      toast.info('This suggestion is advisory only; make the change manually in the editor.')
      return
    }

    rememberCurrentState()
    nodesRef.current = nextNodes
    edgesRef.current = nextEdges
    setNodes(nextNodes)
    setEdges(nextEdges)
    setSelected(null)
    setSuggestions(current => current.filter(item => item.id !== suggestion.id))
    toast.success('Suggestion applied. Review the canvas and save your diagram.')
  }

  const formatVersionDate = value => {
    if (!value) return 'Unknown date'
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return 'Unknown date'
    return date.toLocaleString()
  }

  const buildExportSvg = () => {
    const escapeXml = value =>
      String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;')

    const padding = 70
    const nodeWidth = node => node.measured?.width || node.width || 180
    const nodeHeight = node => node.measured?.height || node.height || 80

    if (!nodes.length) {
      return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="500" viewBox="0 0 900 500">
        <rect width="100%" height="100%" fill="${canvasBackground}"/>
        <text x="450" y="65" text-anchor="middle" font-family="Arial,sans-serif" font-size="28" font-weight="700" fill="#192b3a">${escapeXml(title)}</text>
        <text x="50" y="125" font-family="Arial,sans-serif" font-size="18" fill="#718078">This diagram has no shapes yet.</text>
      </svg>`
    }

    const minX = Math.min(...nodes.map(node => node.position.x))
    const minY = Math.min(...nodes.map(node => node.position.y))
    const maxX = Math.max(...nodes.map(node => node.position.x + nodeWidth(node)))
    const maxY = Math.max(...nodes.map(node => node.position.y + nodeHeight(node)))
    const titleHeight = 86
    const contentWidth = maxX - minX
    const width = Math.max(1600, contentWidth + padding * 2)
    // Use a wide export canvas so the flowchart is visually centred when the SVG
    // is opened in a normal desktop browser window.
    const offsetX = (width - contentWidth) / 2 - minX
    const offsetY = padding + titleHeight - minY
    const height = Math.max(400, maxY - minY + padding * 2 + titleHeight)

    const nodeById = new Map(nodes.map(node => [node.id, node]))

    const edgeMarkup = edges.map(edge => {
      const source = nodeById.get(edge.source)
      const target = nodeById.get(edge.target)
      if (!source || !target) return ''

      const sx = source.position.x + nodeWidth(source) / 2 + offsetX
      const sy = source.position.y + nodeHeight(source) + offsetY
      const tx = target.position.x + nodeWidth(target) / 2 + offsetX
      const ty = target.position.y + offsetY
      const curve = Math.max(35, Math.abs(ty - sy) * 0.45)
      const midX = (sx + tx) / 2
      const midY = (sy + ty) / 2

      return `
        <path d="M ${sx} ${sy} C ${sx} ${sy + curve}, ${tx} ${ty - curve}, ${tx} ${ty}"
          fill="none" stroke="#899b92" stroke-width="2.2"
          ${edge.animated ? 'stroke-dasharray="7 5"' : ''}
          marker-end="url(#arrow)"/>
        ${edge.label ? `
          <rect x="${midX - 20}" y="${midY - 17}" width="40" height="25" rx="6" fill="#fbfcfa"/>
          <text x="${midX}" y="${midY}" text-anchor="middle" font-family="Arial,sans-serif"
            font-size="14" fill="#192b3a">${escapeXml(edge.label)}</text>
        ` : ''}
      `
    }).join('')

    const nodeMarkup = nodes.map(node => {
      const x = node.position.x + offsetX
      const y = node.position.y + offsetY
      const w = nodeWidth(node)
      const h = nodeHeight(node)
      const kind = node.data?.kind || 'process'
      const label = escapeXml(node.data?.label || '')
      const customStyle = node.data?.style || {}
      const fill = customStyle.backgroundColor || (kind === 'decision' ? '#fff3df' : kind === 'start' || kind === 'end' ? '#e8f3ed' : kind === 'input' ? '#eef0fa' : kind === 'note' ? '#fff5d9' : kind === 'document' ? '#edf4f7' : '#e8f3ed')
      const stroke = customStyle.borderColor || (kind === 'decision' ? '#d7b879' : kind === 'input' ? '#a7accb' : kind === 'document' ? '#9ab9c8' : kind === 'note' ? '#e0ca91' : '#86b4a3')
      const strokeWidth = customStyle.borderWidth || 1.6
      let shape = ''

      if (kind === 'start' || kind === 'end') {
        shape = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}"/>`
      } else if (kind === 'decision') {
        const inset = Math.min(w, h) * 0.12
        shape = `<polygon points="${x + w / 2},${y} ${x + w},${y + h / 2} ${x + w / 2},${y + h} ${x},${y + h / 2}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}"/>`
      } else if (kind === 'input') {
        const skew = Math.min(18, w * 0.12)
        shape = `<polygon points="${x + skew},${y} ${x + w},${y} ${x + w - skew},${y + h} ${x},${y + h}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}"/>`
      } else if (kind === 'database') {
        shape = `<path d="M ${x} ${y + 12} C ${x} ${y - 2}, ${x + w} ${y - 2}, ${x + w} ${y + 12} L ${x + w} ${y + h - 12} C ${x + w} ${y + h + 2}, ${x} ${y + h + 2}, ${x} ${y + h - 12} Z M ${x} ${y + 12} C ${x} ${y + 26}, ${x + w} ${y + 26}, ${x + w} ${y + 12}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}"/>`
      } else if (kind === 'document') {
        shape = `<path d="M ${x} ${y} H ${x + w} V ${y + h - 10} Q ${x + w * .75} ${y + h + 5} ${x + w * .5} ${y + h - 4} Q ${x + w * .25} ${y + h - 13} ${x} ${y + h - 3} Z" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}"/>`
      } else if (kind === 'note') {
        shape = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}"/>`
      } else if (kind === 'text') {
        shape = ''
      } else {
        shape = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}"/>`
      }

      const words = String(node.data?.label || '').split(/\s+/)
      const lines = []
      let line = ''
      words.forEach(word => {
        const candidate = line ? `${line} ${word}` : word
        if (candidate.length > 22 && line) {
          lines.push(line)
          line = word
        } else {
          line = candidate
        }
      })
      if (line) lines.push(line)

      const lineHeight = 18
      const firstY = y + h / 2 - ((lines.length - 1) * lineHeight) / 2 + 5
      const textAnchor = kind === 'note' || kind === 'text' ? 'start' : 'middle'
      const textX = kind === 'note' || kind === 'text' ? x + 12 : x + w / 2
      const text = lines.map((part, index) =>
        `<tspan x="${textX}" y="${firstY + index * lineHeight}">${escapeXml(part)}</tspan>`
      ).join('')

      return `${shape}
        <text text-anchor="${textAnchor}" font-family="Arial,sans-serif" font-size="${customStyle.fontSize || 14}" font-weight="${customStyle.fontWeight || 500}" fill="${customStyle.color || "#30434a"}">${text}</text>`
    }).join('')

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <defs>
        <marker id="arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
          <path d="M0,0 L8,4 L0,8 Z" fill="#899b92"/>
        </marker>
      </defs>
      <rect width="100%" height="100%" fill="${canvasBackground}"/>
      <text x="${width / 2}" y="${padding + 25}" text-anchor="middle" font-family="Arial,sans-serif" font-size="25"
        font-weight="700" fill="#192b3a">${escapeXml(title)}</text>
      ${edgeMarkup}
      ${nodeMarkup}
    </svg>`
  }

  const exportDiagram = async format => {
    const svgMarkup = buildExportSvg()
    const filename = makeSafeFilename(title)
    const svgBlob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' })
    const svgUrl = URL.createObjectURL(svgBlob)

    const downloadBlob = (blob, extension) => {
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `${filename}.${extension}`
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    }

    if (format === 'svg') {
      downloadBlob(svgBlob, 'svg')
      URL.revokeObjectURL(svgUrl)
      toast.success('SVG export downloaded.')
      setExportOpen(false)
      return
    }

    if (format === 'png') {
      try {
        const image = new Image()
        image.onload = () => {
          const scale = 2
          const canvas = document.createElement('canvas')
          canvas.width = image.naturalWidth * scale
          canvas.height = image.naturalHeight * scale
          const context = canvas.getContext('2d')

          if (!context) {
            URL.revokeObjectURL(svgUrl)
            toast.error('Your browser could not create the PNG image.')
            return
          }

          context.scale(scale, scale)
          context.drawImage(image, 0, 0)
          canvas.toBlob(blob => {
            URL.revokeObjectURL(svgUrl)
            if (!blob) {
              toast.error('Unable to create the PNG file.')
              return
            }
            downloadBlob(blob, 'png')
            toast.success('PNG export downloaded.')
          }, 'image/png')
        }
        image.onerror = () => {
          URL.revokeObjectURL(svgUrl)
          toast.error('Unable to render the diagram as PNG.')
        }
        image.src = svgUrl
      } catch {
        URL.revokeObjectURL(svgUrl)
        toast.error('Unable to export this diagram as PNG.')
      }
      setExportOpen(false)
      return
    }

    if (format === 'pdf') {
      const printWindow = window.open('', '_blank')
      if (!printWindow) {
        URL.revokeObjectURL(svgUrl)
        toast.error('Please allow pop-ups to export as PDF.')
        setExportOpen(false)
        return
      }

      printWindow.document.open()
      printWindow.document.write(`<!doctype html>
        <html>
          <head>
            <title>${title.replace(/[<>&"]/g, '')}</title>
            <style>
              @page { size: landscape; margin: 12mm; }
              html, body { margin: 0; padding: 0; background: #fff; }
              body { display: flex; min-height: 100vh; align-items: center; justify-content: center; }
              img { display: block; width: 100%; height: auto; max-height: 95vh; object-fit: contain; }
            </style>
          </head>
          <body>
            <img id="diagram-export" src="${svgUrl}" alt="FlowForge diagram"/>
            <script>
              const image = document.getElementById('diagram-export');
              image.onload = () => setTimeout(() => window.print(), 250);
              image.onerror = () => document.body.innerHTML = '<p>Unable to load diagram for printing.</p>';
              window.onafterprint = () => window.close();
            </script>
          </body>
        </html>`)
      printWindow.document.close()
      setExportOpen(false)
      toast.info('In the print window, choose “Save as PDF”.')
    }
  }

  if (loadingDiagram) {
    return <div className="auth-loading">Loading your diagram…</div>
  }

  return (
    <div className="editor-shell editor-shell-v2">
      <header className="editor-header editor-header-v2">
        <div className="editor-brand editor-brand-v3">
          <BackButton fallback="/app/diagrams" className="back-button" ariaLabel="Back to diagrams" />
          <Brand />
          <span className="editor-divider" />
          <div className="editor-breadcrumb"><span>Workspace</span><ChevronDown size={12}/></div>
          <input
            value={title}
            onChange={event => setTitle(event.target.value)}
            aria-label="Diagram title"
            maxLength={140}
            disabled={Boolean(previewingVersion)}
          />
          <div className="editor-header-spacer" />
          <span className={`save-state autosave-state autosave-${saveStatus}`} aria-live="polite">
            {saving || saveStatus === 'saving' ? 'Saving…' : saveStatus === 'error' ? 'Save failed' : saveStatus === 'unsaved' ? 'Unsaved changes' : 'All changes saved'}
          </span>
          <button className="editor-header-action" type="button" onClick={loadVersions} disabled={!id || saving || sharing || Boolean(previewingVersion)}>
            <History size={14}/> History
          </button>
          <button className="editor-header-action" type="button" onClick={saveDiagram} disabled={saving || sharing || Boolean(previewingVersion)}>
            <Save size={14}/> {saving ? 'Saving…' : 'Save'}
          </button>
          <button className="button button-teal editor-share editor-share-v3" onClick={shareDiagram} disabled={sharing || saving || Boolean(previewingVersion)}>
            {sharing ? 'Sharing…' : <><Users size={14}/> Share</>}
          </button>
        </div>

        <div className="editor-actions editor-actions-v3">
          <div className="editor-command-group" aria-label="Canvas tools">
            <button className={`editor-command ${canvasMode === 'select' ? 'active' : ''}`} type="button" onClick={() => setCanvasMode('select')} title="Select"><MousePointer2 size={15}/> <span>Select</span></button>
            <button className={`editor-command ${canvasMode === 'pan' ? 'active' : ''}`} type="button" onClick={() => setCanvasMode('pan')} title="Pan"><Hand size={15}/> <span>Pan</span></button>
            <button className={`editor-command ${canvasMode === 'connect' ? 'active' : ''}`} type="button" onClick={() => setCanvasMode('connect')} title="Connector"><GitBranch size={15}/> <span>Connector</span></button>
            <button className="editor-command" type="button" onClick={() => addNode('text')} title="Add text label"><Type size={15}/> <span>Text</span></button>
            <button className="editor-command" type="button" onClick={() => addNode('note')} title="Add sticky note"><StickyNote size={15}/> <span>Note</span></button>
            <button className="editor-command" type="button" onClick={autoArrangeNodes} disabled={Boolean(previewingVersion)} title="Apply selected layout"><Workflow size={15}/> <span>Layout</span></button>
            <select className="editor-layout-select-v3" aria-label="Layout direction" value={layoutMode} onChange={event => setLayoutMode(event.target.value)} disabled={Boolean(previewingVersion)}>
              <option value="horizontal">Left to Right</option>
              <option value="hierarchical">Top to Bottom</option>
              <option value="tree">Tree</option>
              <option value="compact">Compact</option>
            </select>
          </div>

          <div className="editor-command-group editor-command-history">
            <button className="editor-command icon-only" type="button" onClick={undo} disabled={pastRef.current.length === 0} title="Undo"><Undo2 size={16}/></button>
            <button className="editor-command icon-only" type="button" onClick={redo} disabled={futureRef.current.length === 0} title="Redo"><Redo2 size={16}/></button>
          </div>
          <div className="editor-command-group editor-selection-compact">
            <span className="editor-selection-count">{selectedCount} selected</span>
            <button className="editor-command icon-only" type="button" title="Group selected" onClick={groupSelectedNodes} disabled={selectedCount < 2 || Boolean(previewingVersion)}><Group size={14}/></button>
            <button className="editor-command icon-only" type="button" title="Ungroup selected" onClick={ungroupSelectedNodes} disabled={selectedCount < 1 || Boolean(previewingVersion)}><Ungroup size={14}/></button>
            <button className="editor-command icon-only" type="button" title="Align left" onClick={() => alignSelectedNodes('left')} disabled={selectedCount < 2 || Boolean(previewingVersion)}><AlignLeft size={14}/></button>
            <button className="editor-command icon-only" type="button" title="Align center" onClick={() => alignSelectedNodes('center-h')} disabled={selectedCount < 2 || Boolean(previewingVersion)}><AlignCenterHorizontal size={14}/></button>
          </div>

          <div className="editor-command-spacer"/>
          {id && <button className="editor-command" type="button" onClick={() => setCommentsOpen(value => !value)} title="Comments"><MessageSquare size={15}/><span>Comments</span></button>}
          <div className="editor-export-wrap">
            <button className="editor-command" type="button" onClick={() => setExportOpen(value => !value)} disabled={Boolean(previewingVersion)} aria-haspopup="menu" aria-expanded={exportOpen}>
              <Download size={15}/><span>Export</span>
            </button>
            {exportOpen && (
              <div className="editor-export-menu" role="menu">
                <button type="button" role="menuitem" onClick={() => exportDiagram('png')}><span className="export-format">PNG</span><span><strong>PNG image</strong><small>High-resolution image</small></span></button>
                <button type="button" role="menuitem" onClick={() => exportDiagram('svg')}><span className="export-format">SVG</span><span><strong>SVG vector</strong><small>Scalable graphic</small></span></button>
                <button type="button" role="menuitem" onClick={() => exportDiagram('pdf')}><span className="export-format">PDF</span><span><strong>PDF document</strong><small>Print or save as PDF</small></span></button>
              </div>
            )}
          </div>
          <button className="editor-command editor-ai-command" type="button" onClick={() => { setAiEditOpen(value => !value); setAiEditProposal(null) }} disabled={Boolean(previewingVersion) || aiEditLoading}><Sparkles size={15}/><span>Ask AI</span></button>
          <button className="editor-command" type="button" onClick={getAiSuggestions} disabled={Boolean(previewingVersion) || loadingSuggestions} title="Review diagram with AI"><WandSparkles size={14}/><span>AI Review</span></button>
          <button className="editor-command" type="button" onClick={() => setValidationOpen(true)} title="Check diagram"><ListChecks size={15}/><span>Check</span><span className="validation-count">{validationFindings.length}</span></button>
          <button className={`editor-command ${snapEnabled ? 'active' : ''}`} type="button" onClick={() => setSnapEnabled(value => !value)} aria-pressed={snapEnabled} title="Snap to grid"><Grid3X3 size={15}/><span>Snap {snapEnabled ? 'On' : 'Off'}</span></button>
          <label className="grid-spacing-control editor-grid-v3"><span>Grid</span><select value={gridSpacing} onChange={event => setGridSpacing(Number(event.target.value))} disabled={Boolean(previewingVersion)} aria-label="Grid spacing"><option value={10}>10 px</option><option value={16}>16 px</option><option value={22}>22 px</option><option value={30}>30 px</option><option value={40}>40 px</option></select></label>
          <span className={`live-presence-status ${liveStatus}`} title={liveStatus === 'live' ? 'Live connection active' : 'Live connection reconnecting'}>{liveStatus === 'live' ? 'Live' : 'Offline'}</span>
          {id && <button className="editor-command" type="button" onClick={async () => { const email = window.prompt('Enter the FlowForge account email to invite:'); if (email && id) { try { await request(`/workspace/diagrams/${id}/collaborators`, { method: 'POST', body: JSON.stringify({ email }) }); toast.success('Collaborator invited. They can now edit this diagram.') } catch (error) { toast.error(error.message) } } }} title="Invite collaborator"><Users size={15}/><span>Collaborate</span></button>}
          <button className="editor-command" type="button" onClick={() => setShortcutsOpen(true)} title="Keyboard shortcuts"><Keyboard size={15}/><span>Shortcuts</span></button>
        </div>
      </header>

      {previewingVersion && (
        <div className="version-preview-banner">
          <div>
            <strong>Previewing an older version</strong>
            <span>{formatVersionDate(previewingVersion.createdAt)} · Your saved diagram is unchanged.</span>
          </div>
          <button type="button" onClick={exitVersionPreview}>
            <X size={15} /> Exit preview
          </button>
        </div>
      )}

      {historyOpen && (
        <div className="version-history-backdrop" onMouseDown={event => {
          if (event.target === event.currentTarget) setHistoryOpen(false)
        }}>
          <section className="version-history-dialog" role="dialog" aria-modal="true" aria-labelledby="version-history-title">
            <header className="version-history-header">
              <div>
                <span className="version-history-eyebrow">DIAGRAM HISTORY</span>
                <h2 id="version-history-title">Version history</h2>
                <p>Review previous saved states and restore one when needed.</p>
              </div>
              <button type="button" className="version-history-close" onClick={() => setHistoryOpen(false)} aria-label="Close version history">
                <X size={19} />
              </button>
            </header>

            {loadingVersions ? (
              <div className="version-history-empty">Loading saved versions…</div>
            ) : versions.length === 0 ? (
              <div className="version-history-empty">
                <History size={25} />
                <strong>No previous versions yet</strong>
                <span>Save changes to this diagram to build its version history.</span>
              </div>
            ) : (
              <div className="version-history-list">
                {versions.map((version, index) => (
                  <article className="version-history-item" key={version._id || `${version.createdAt}-${index}`}>
                    <div className="version-history-item-main">
                      <div className="version-history-icon"><History size={16} /></div>
                      <div>
                        <strong>Version {versions.length - index}</strong>
                        <span>{formatVersionDate(version.createdAt)}</span>
                        <small>{version.nodes?.length || 0} shapes · {version.edges?.length || 0} connectors</small>
                      </div>
                    </div>
                    <div className="version-history-actions">
                      <button
                        type="button"
                        className="version-preview-button"
                        onClick={() => startVersionPreview(version)}
                        disabled={Boolean(previewingVersion) || Boolean(restoringVersionId)}
                      >
                        Preview
                      </button>
                      <button
                        type="button"
                        className="version-restore-button"
                        onClick={() => restoreVersion(version)}
                        disabled={Boolean(restoringVersionId) || Boolean(previewingVersion)}
                      >
                        <RotateCcw size={14} />
                        {restoringVersionId === version._id ? 'Restoring…' : 'Restore'}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}

            <footer className="version-history-footer">
              <span>Restoring a version preserves the current diagram as another version.</span>
              <button type="button" onClick={() => setHistoryOpen(false)}>Done</button>
            </footer>
          </section>
        </div>
      )}

      {commentsOpen && <aside className="comments-drawer" aria-label="Diagram comments">
        <header><div><strong>Discussion</strong><small>{comments.length} comments · Use @email to mention a teammate</small></div><button type="button" onClick={() => setCommentsOpen(false)} aria-label="Close comments"><X size={18}/></button></header>
        <div className="comments-list">{comments.length ? comments.filter(comment => !comment.parentComment).map(comment => <article className={`comment-item ${comment.resolved ? 'resolved' : ''}`} key={comment._id}><div className="comment-avatar">{(comment.author?.name || 'U').slice(0,1).toUpperCase()}</div><div><strong>{comment.author?.name || 'FlowForge user'}</strong><small>{new Date(comment.createdAt).toLocaleString()}</small><p>{comment.body}</p><div className="comment-actions"><button className="comment-reply-button" type="button" onClick={() => setReplyTo(comment)}>Reply</button><button className="comment-reply-button" type="button" onClick={() => toggleCommentResolved(comment)}>{comment.resolved ? 'Reopen' : 'Resolve'}</button></div>{comments.filter(reply => String(reply.parentComment?._id || reply.parentComment) === String(comment._id)).map(reply => <div className="comment-reply" key={reply._id}><strong>{reply.author?.name || 'FlowForge user'}</strong><small>{new Date(reply.createdAt).toLocaleString()}</small><p>{reply.body}</p></div>)}{comment.resolved && <span className="comment-resolved-label">Resolved</span>}</div></article>) : <div className="comments-empty"><MessageSquare size={24}/><strong>Start the discussion</strong><span>Share feedback or mention a teammate using @email.</span></div>}</div>
        <form onSubmit={submitComment} className="comment-composer">{replyTo && <div className="replying-to">Replying to {replyTo.author?.name || 'comment'} <button type="button" onClick={() => setReplyTo(null)}>Cancel</button></div>}<textarea value={commentDraft} onChange={event => setCommentDraft(event.target.value)} maxLength={2000} placeholder="Write a comment… Use @name@email.com to mention someone"/><button className="button button-teal" type="submit" disabled={!commentDraft.trim()}>Post comment</button></form>
        <div className="collaborator-invite-row"><input id="collaborator-email" value={collaboratorEmail} onChange={event => setCollaboratorEmail(event.target.value)} type="email" placeholder="teammate@email.com"/><button id="collaborator-invite-action" type="button" onClick={inviteCollaborator} disabled={collaborating || !collaboratorEmail.trim()}>{collaborating ? 'Inviting…' : 'Invite'}</button></div>
      </aside>}

      <div className={`editor-workspace ${mobilePanel ? 'mobile-panel-visible' : ''}`}>
        <div className="mobile-editor-tabs" role="group" aria-label="Editor panels">
          <button type="button" className={mobilePanel === 'shapes' ? 'active' : ''} onClick={() => setMobilePanel(current => current === 'shapes' ? '' : 'shapes')}>
            <Shapes size={15} /> Shapes
          </button>
          <button type="button" className={mobilePanel === 'properties' ? 'active' : ''} onClick={() => setMobilePanel(current => current === 'properties' ? '' : 'properties')}>
            <Palette size={15} /> Properties
          </button>
          {mobilePanel && <button type="button" className="mobile-panel-close" onClick={() => setMobilePanel('')}><X size={15} /> Close</button>}
        </div>
        <aside className={`shape-panel editor-shapes-v2 ${mobilePanel === 'shapes' ? 'mobile-panel-open' : ''}`}>
          <div className="editor-sidebar-title">
            <div><span className="editor-panel-kicker">LIBRARY</span><h2><Shapes size={17}/> Shapes</h2></div>
            <span className="editor-panel-count">{filteredShapes.length}</span>
          </div>
          <label className="editor-shape-search">
            <Search size={15}/>
            <input value={shapeSearch} onChange={event => setShapeSearch(event.target.value)} placeholder="Find a shape..." aria-label="Find a shape"/>
            {shapeSearch && <button type="button" onClick={() => setShapeSearch('')} aria-label="Clear search"><X size={13}/></button>}
          </label>
          <div className="editor-shape-category">FLOWCHART</div>
          <div className="editor-shape-grid" aria-label="Flowchart shapes">
            {flowchartShapes.map(shape => (
              <button className={`editor-shape-tile editor-shape-${shape.kind}`} key={shape.kind} type="button" onClick={() => addNode(shape.kind)} disabled={Boolean(previewingVersion)} title={`Add ${shape.label}`}>
                <span className={`shape-swatch swatch-${shape.kind}`}/><span>{shape.label}</span>
              </button>
            ))}
          </div>
          <div className="editor-shape-category editor-annotation-heading">ANNOTATIONS</div>
          <div className="editor-annotation-list">
            {annotationShapes.map(shape => (
              <button className="editor-annotation-item" key={shape.kind} type="button" onClick={() => addNode(shape.kind)} disabled={Boolean(previewingVersion)}>
                {shape.kind === 'text' ? <Type size={14}/> : <StickyNote size={14}/>}<span>{shape.label}</span><Plus size={13}/>
              </button>
            ))}
            <button className={`editor-annotation-item ${canvasMode === 'connect' ? 'active' : ''}`} type="button" onClick={() => setCanvasMode('connect')} disabled={Boolean(previewingVersion)}>
              <GitBranch size={14}/><span>Connector</span><Plus size={13}/>
            </button>
          </div>
          {filteredShapes.length === 0 && <div className="editor-shape-empty">No matching shapes.</div>}
          <div className="editor-shape-tip"><Sparkles size={14}/><span>Choose Pan in the toolbar to move around the canvas. Drag to select multiple shapes.</span></div>
        </aside>

        <main className="canvas-area">
          <div className="editor-page-indicator">
            <span className="editor-page-icon"><FileText size={13}/></span>
            <span>Page 1</span><span className="editor-page-slash">/</span><strong>{title || 'Untitled diagram'}</strong>
          </div>


          {aiEditOpen && (
            <section className="ai-edit-panel" aria-label="Edit diagram with AI">
              <header className="ai-edit-header">
                <div>
                  <span className="ai-suggestions-eyebrow"><WandSparkles size={13} /> FLOWFORGE AI</span>
                  <h3>Edit diagram with AI</h3>
                  <p>Describe the changes you want. Review before applying.</p>
                </div>
                <button type="button" className="ai-suggestions-close" onClick={() => setAiEditOpen(false)} aria-label="Close AI editor"><X size={17} /></button>
              </header>
              <form className="ai-edit-form" onSubmit={requestAiEdit}>
                <textarea
                  value={aiEditInstruction}
                  onChange={event => setAiEditInstruction(event.target.value)}
                  placeholder="e.g. Add a decision after Verify documents with Yes and No branches…"
                  maxLength={1000}
                  rows={4}
                  disabled={aiEditLoading || Boolean(previewingVersion)}
                />
                <div className="ai-edit-examples">
                  <button type="button" onClick={() => setAiEditInstruction('Add a decision after the verification step with Yes and No branches.')}>Add decision branches</button>
                  <button type="button" onClick={() => setAiEditInstruction('Add an explicit end node after the final step.')}>Add an end node</button>
                </div>
                <button className="ai-edit-submit" type="submit" disabled={aiEditLoading || aiEditInstruction.trim().length < 5}>
                  {aiEditLoading ? <><span className="ai-suggestions-spinner" /> Preparing changes…</> : <><WandSparkles size={15} /> Generate changes</>}
                </button>
              </form>
              {aiEditProposal && (
                <div className="ai-edit-proposal">
                  <strong>Proposed changes</strong>
                  {aiEditProposal.summary && <p className="ai-edit-summary">{aiEditProposal.summary}</p>}
                  {aiEditProposal.operations.length ? (
                    <>
                      <ol>{aiEditProposal.operations.map((operation, index) => <li key={operation.id || index}><b>{operation.title}</b>{operation.reason && <span>{operation.reason}</span>}</li>)}</ol>
                      <button type="button" className="ai-edit-apply" onClick={applyAiEditProposal}>Apply changes</button>
                    </>
                  ) : <p className="ai-edit-summary">No safe changes were generated. Try describing the exact step or branch you want to change.</p>}
                </div>
              )}
              <footer className="ai-suggestions-footer">AI edits are suggestions. Review the diagram before saving.</footer>
            </section>
          )}

          {suggestionsOpen && (
            <section className="ai-suggestions-panel" aria-label="AI diagram suggestions">
              <header className="ai-suggestions-header">
                <div>
                  <span className="ai-suggestions-eyebrow"><Sparkles size={13} /> FLOWFORGE AI</span>
                  <h3>Diagram suggestions</h3>
                  <p>Review each idea before applying it.</p>
                </div>
                <button type="button" className="ai-suggestions-close" onClick={() => setSuggestionsOpen(false)} aria-label="Close suggestions"><X size={17} /></button>
              </header>
              {loadingSuggestions ? (
                <div className="ai-suggestions-state"><span className="ai-suggestions-spinner" />Analysing your flowchart…</div>
              ) : suggestions.length === 0 ? (
                <div className="ai-suggestions-state">
                  <Sparkles size={22} />
                  <strong>No pending suggestions</strong>
                  <span>Run the review again after making changes to your diagram.</span>
                  <button type="button" onClick={getAiSuggestions}>Analyse again</button>
                </div>
              ) : (
                <div className="ai-suggestions-list">
                  {suggestions.map((suggestion, index) => (
                    <article className="ai-suggestion-card" key={suggestion.id || `${suggestion.title}-${index}`}>
                      <div className="ai-suggestion-meta">
                        <span className={`ai-suggestion-priority ${String(suggestion.priority || 'medium').toLowerCase()}`}>{suggestion.priority || 'Suggestion'}</span>
                        <span>Suggestion {index + 1}</span>
                      </div>
                      <strong>{suggestion.title}</strong>
                      <p>{suggestion.description}</p>
                      <div className="ai-suggestion-actions">
                        <button type="button" onClick={() => applyAiSuggestion(suggestion)}>Apply</button>
                        <button type="button" onClick={() => setSuggestions(current => current.filter(item => item.id !== suggestion.id))}>Dismiss</button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
              <footer className="ai-suggestions-footer">AI recommendations can be imperfect. Check the flow before saving.</footer>
            </section>
          )}
          <ReactFlow
            style={{ background: canvasBackground }}
            nodes={nodes}
            edges={edges}
            onNodesChange={previewingVersion ? undefined : handleNodesChange}
            onNodeDrag={previewingVersion ? undefined : handleNodeDrag}
            onNodeDragStop={clearAlignmentGuides}
            onEdgesChange={previewingVersion ? undefined : handleEdgesChange}
            onConnect={previewingVersion ? undefined : onConnect}
            nodesDraggable={!previewingVersion && canvasMode !== 'pan' && canvasMode !== 'connect'}
            panOnDrag={canvasMode === 'pan'}
            nodesConnectable={!previewingVersion}
            onMoveEnd={(_, viewport) => setZoomLevel(Math.round(viewport.zoom * 100))}
            elementsSelectable={!previewingVersion}
            selectionOnDrag={!previewingVersion && canvasMode === 'select'}
            selectionMode="partial"
            snapToGrid={snapEnabled && !previewingVersion}
            snapGrid={[gridSpacing, gridSpacing]}
            multiSelectionKeyCode="Control"
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            fitView
            fitViewOptions={{ padding: 0.2, minZoom: 0.65, maxZoom: 1.15 }}
            onNodeClick={(_, node) => {
              setInspectorTab('node')
              if (node.data?.flowforgeGroupId) {
                const groupId = node.data.flowforgeGroupId
                const next = nodesRef.current.map(item => ({ ...item, selected: item.data?.flowforgeGroupId === groupId }))
                nodesRef.current = next
                setNodes(next)
                setSelected(next.find(item => item.id === node.id) || node)
              } else setSelected(node)
              setSelectedEdges([])
            }}
            onSelectionChange={({ nodes: selectedNodes, edges: selectedEdgeItems }) => {
              setSelected(selectedNodes[0] || null)
              setSelectedEdges(selectedEdgeItems || [])
              if (selectedNodes.length || selectedEdgeItems.length) setInspectorTab('node')
            }}
            onPaneClick={() => { setSelected(null); setSelectedEdges([]); setInspectorTab('canvas') }}
          >
            <Background color="#dce3df" gap={gridSpacing} size={1} />
            <ViewportPortal>
              <svg className="flowforge-alignment-guides" aria-hidden="true">
                {alignmentGuides.map((guide, index) => guide.type === 'vertical' ? (
                  <line key={`v-${index}`} x1={guide.position} y1={guide.start} x2={guide.position} y2={guide.end} />
                ) : (
                  <line key={`h-${index}`} x1={guide.start} y1={guide.position} x2={guide.end} y2={guide.position} />
                ))}
              </svg>
            </ViewportPortal>
            <Controls showInteractive={false} />
            <MiniMap pannable zoomable />
          </ReactFlow>
          <div className="editor-canvas-footer">
            <span>Page 1 of 1</span><i/>
            <span>{nodes.length} nodes</span><i/>
            <span>{edges.length} connectors</span>
            <span className="editor-footer-spacer"/>
            <span>{snapEnabled ? 'Snap to grid' : 'Free positioning'}</span>
            <strong>{zoomLevel}% zoom</strong>
          </div>
        </main>

        <aside className={`properties-panel editor-properties-v2 ${mobilePanel === 'properties' ? 'mobile-panel-open' : ''}`}>
          <div className="editor-inspector-title"><h2>Properties</h2><button type="button" title="Inspector options"><PanelRight size={15}/></button></div>
          <div className="editor-inspector-tabs" role="tablist" aria-label="Property panel tabs">
            <button type="button" role="tab" aria-selected={Boolean(selected || selectedEdge) && inspectorTab === 'node'} className={(Boolean(selected || selectedEdge) && inspectorTab === 'node') ? 'active' : ''} onClick={() => setInspectorTab('node')}>Node</button>
            <button type="button" role="tab" aria-selected={inspectorTab === 'canvas'} className={inspectorTab === 'canvas' ? 'active' : ''} onClick={() => setInspectorTab('canvas')}>Canvas</button>
          </div>

          {inspectorTab === 'canvas' ? (
            <div className="editor-inspector-section">
              <span className="editor-inspector-kicker">CANVAS</span>
              <label className="property-label">Canvas background
                <input type="color" value={canvasBackground} onChange={event => updateCanvasBackground(event.target.value)} disabled={Boolean(previewingVersion)}/>
              </label>
              <label className="property-label">Grid spacing
                <select value={gridSpacing} onChange={event => setGridSpacing(Number(event.target.value))} disabled={Boolean(previewingVersion)}>
                  <option value={10}>10 px</option><option value={16}>16 px</option><option value={22}>22 px</option><option value={30}>30 px</option><option value={40}>40 px</option>
                </select>
              </label>
              <label className="editor-inspector-toggle"><input type="checkbox" checked={snapEnabled} onChange={event => setSnapEnabled(event.target.checked)} disabled={Boolean(previewingVersion)}/><span>Snap to grid</span></label>
            </div>
          ) : selectedEdge && !selected ? (
            <>
              <p className="property-caption">Selected connector{selectedEdges.length > 1 ? `s (${selectedEdges.length})` : ''}</p>
              <label className="property-label">
                Connector label
                <input
                  value={selectedEdge.label || ''}
                  onChange={event => updateSelectedEdges('label', event.target.value)}
                  disabled={Boolean(previewingVersion)}
                  placeholder="e.g. Yes, Approved, Next"
                />
              </label>
              <div className="edge-customization-section">
                <div className="customization-heading"><Palette size={15} /> Connector appearance</div>
                <label className="property-label">
                  Line style
                  <select value={selectedEdge.type || 'default'} onChange={event => updateSelectedEdges('type', event.target.value)} disabled={Boolean(previewingVersion)}>
                    <option value="default">Curved</option>
                    <option value="smoothstep">Smooth step</option>
                    <option value="straight">Straight</option>
                  </select>
                </label>
                <label className="property-label">
                  Line color
                  <input type="color" value={selectedEdge.style?.stroke || '#287c78'} onChange={event => updateSelectedEdges('style', { stroke: event.target.value })} disabled={Boolean(previewingVersion)} />
                </label>
                <label className="property-label">
                  Line thickness
                  <select value={selectedEdge.style?.strokeWidth || 2} onChange={event => updateSelectedEdges('style', { strokeWidth: Number(event.target.value) })} disabled={Boolean(previewingVersion)}>
                    <option value={1}>1 px</option><option value={1.5}>1.5 px</option><option value={2}>2 px</option><option value={3}>3 px</option><option value={4}>4 px</option>
                  </select>
                </label>
                <label className="property-label">
                  Start arrow
                  <select value={selectedEdge.markerStart?.type || 'none'} onChange={event => updateSelectedEdges('markerStart', event.target.value === 'none' ? null : event.target.value)} disabled={Boolean(previewingVersion)}>
                    <option value="none">None</option><option value={MarkerType.Arrow}>Arrow</option><option value={MarkerType.ArrowClosed}>Filled arrow</option>
                  </select>
                </label>
                <label className="property-label">
                  End arrow
                  <select value={selectedEdge.markerEnd?.type || 'none'} onChange={event => updateSelectedEdges('markerEnd', event.target.value === 'none' ? null : event.target.value)} disabled={Boolean(previewingVersion)}>
                    <option value="none">None</option><option value={MarkerType.Arrow}>Arrow</option><option value={MarkerType.ArrowClosed}>Filled arrow</option>
                  </select>
                </label>
                <label className="edge-animation-toggle">
                  <input type="checkbox" checked={Boolean(selectedEdge.animated)} onChange={event => updateSelectedEdges('animated', event.target.checked)} disabled={Boolean(previewingVersion)} />
                  <span><strong>Animated connector</strong><small>Show directional motion along this line</small></span>
                </label>
              </div>
              {selectedEdges.length > 1 && <p className="edge-selection-note">Changes apply to all {selectedEdges.length} selected connectors.</p>}
            </>
          ) : selected ? (
            <>
              <span className="editor-inspector-kicker">CONTENT</span>
              <label className="property-label">
                Label
                <input
                  value={selected.data?.label || ''}
                  onChange={event => updateLabel(event.target.value)}
                  disabled={Boolean(previewingVersion)}
                />
              </label>

              <div className="property-label">
                Shape type
                <div className="property-value">{selected.data?.kind || 'process'}</div>
              </div>

              <div className="editor-inspector-section">
                <span className="editor-inspector-kicker">GEOMETRY</span>
                <div className="editor-geometry-grid">
                  <label className="property-label">X<input type="number" value={Math.round(selected.position?.x || 0)} onChange={event => updateNodeGeometry('x', event.target.value)} disabled={Boolean(previewingVersion)}/></label>
                  <label className="property-label">Y<input type="number" value={Math.round(selected.position?.y || 0)} onChange={event => updateNodeGeometry('y', event.target.value)} disabled={Boolean(previewingVersion)}/></label>
                  <label className="property-label">Width<input type="number" min="40" value={Math.round(selected.data?.style?.width || selected.width || 180)} onChange={event => updateNodeGeometry('width', event.target.value)} disabled={Boolean(previewingVersion)}/></label>
                  <label className="property-label">Height<input type="number" min="40" value={Math.round(selected.data?.style?.height || selected.height || 58)} onChange={event => updateNodeGeometry('height', event.target.value)} disabled={Boolean(previewingVersion)}/></label>
                </div>
              </div>

              <div className="customization-section">
                <span className="editor-inspector-kicker">APPEARANCE</span>
                <div className="customization-heading"><Palette size={15} /> Styling</div>
                <label className="property-label">
                  Fill
                  <input type="color" value={selected.data?.style?.backgroundColor || (selected.data?.kind === 'decision' ? '#fff3df' : '#e8f3ed')} onChange={event => updateNodeStyle('backgroundColor', event.target.value)} disabled={Boolean(previewingVersion)} />
                </label>
                <label className="property-label">
                  Stroke
                  <input type="color" value={selected.data?.style?.borderColor || '#86b4a3'} onChange={event => updateNodeStyle('borderColor', event.target.value)} disabled={Boolean(previewingVersion)} />
                </label>
                <label className="property-label">
                  Text color
                  <input type="color" value={selected.data?.style?.color || '#30434a'} onChange={event => updateNodeStyle('color', event.target.value)} disabled={Boolean(previewingVersion)} />
                </label>
                <label className="property-label">
                  Text alignment
                  <select value={selected.data?.style?.textAlign || (selected.data?.kind === 'note' || selected.data?.kind === 'text' ? 'left' : 'center')} onChange={event => updateNodeStyle('textAlign', event.target.value)} disabled={Boolean(previewingVersion)}>
                    <option value="left">Left</option><option value="center">Center</option><option value="right">Right</option>
                  </select>
                </label>
                <label className="property-label">
                  Font size
                  <select value={selected.data?.style?.fontSize || 14} onChange={event => updateNodeStyle('fontSize', Number(event.target.value))} disabled={Boolean(previewingVersion)}>
                    <option value={12}>12 px</option><option value={14}>14 px</option><option value={16}>16 px</option><option value={18}>18 px</option><option value={20}>20 px</option><option value={24}>24 px</option>
                  </select>
                </label>
                <label className="property-label">
                  Font weight
                  <select value={selected.data?.style?.fontWeight || 500} onChange={event => updateNodeStyle('fontWeight', Number(event.target.value))} disabled={Boolean(previewingVersion)}>
                    <option value={400}>Regular</option><option value={500}>Medium</option><option value={600}>Semibold</option><option value={700}>Bold</option>
                  </select>
                </label>
                <label className="property-label">
                  Stroke weight
                  <select value={selected.data?.style?.borderWidth || 1.6} onChange={event => updateNodeStyle('borderWidth', Number(event.target.value))} disabled={Boolean(previewingVersion)}>
                    <option value={1}>1 px</option><option value={1.6}>2 px</option><option value={2.5}>2.5 px</option><option value={3}>3 px</option><option value={4}>4 px</option>
                  </select>
                </label>
              </div>

              <div className="editor-connection-summary">
                <span className="editor-inspector-kicker">CONNECTIONS</span>
                <strong>{edges.filter(edge => edge.source === selected.id || edge.target === selected.id).length} connected</strong>
              </div>
              <button
                className="editor-edit-connections"
                type="button"
                disabled={Boolean(previewingVersion) || !edges.some(edge => edge.source === selected.id || edge.target === selected.id)}
                onClick={() => {
                  const connectedEdges = edges.filter(edge => edge.source === selected.id || edge.target === selected.id)
                  setSelected(null)
                  setSelectedEdges(connectedEdges)
                  setInspectorTab('node')
                }}
              >
                <GitBranch size={13}/> Edit branch labels
              </button>

              <button
                className="delete-node"
                disabled={Boolean(previewingVersion)}
                type="button"
                onClick={() => {
                  rememberCurrentState()

                  const nextNodes = nodesRef.current.filter(
                    node => node.id !== selected.id
                  )
                  const nextEdges = edgesRef.current.filter(
                    edge => edge.source !== selected.id && edge.target !== selected.id
                  )

                  nodesRef.current = nextNodes
                  edgesRef.current = nextEdges
                  setNodes(nextNodes)
                  setEdges(nextEdges)
                  setSelected(null)
                  setSelectedEdges([])
                }}
              >
                Delete element
              </button>
            </>
          ) : (
            <div className="empty-properties">
              <div><Shapes size={22} /></div>
              <strong>Nothing selected</strong>
              <p>Select an element on the canvas to edit its properties.</p>
            </div>
          )}
        </aside>
      </div>

      {validationOpen && (
        <div className="validation-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setValidationOpen(false) }}>
          <section className="validation-dialog" role="dialog" aria-modal="true" aria-labelledby="validation-title">
            <div className="validation-header">
              <div><span className="validation-kicker">DIAGRAM QUALITY CHECK</span><h2 id="validation-title">Diagram check</h2><p>Review common structural issues before sharing or exporting.</p></div>
              <button type="button" className="icon-button" onClick={() => setValidationOpen(false)} aria-label="Close diagram check"><X size={18} /></button>
            </div>
            <div className="validation-summary">
              {validationFindings.length === 0 ? <><CheckCircle2 size={20} /><strong>No common issues found</strong><span>Your diagram passed these basic checks.</span></> : <><AlertTriangle size={20} /><strong>{validationFindings.length} item{validationFindings.length === 1 ? '' : 's'} to review</strong><span>These are suggestions, not blockers.</span></>}
            </div>
            {validationFindings.length > 0 && <div className="validation-findings">{validationFindings.map(finding => (
              <button type="button" className={`validation-finding validation-${finding.severity}`} key={finding.id} onClick={() => focusValidationFinding(finding)}>
                <span className="validation-finding-icon">{finding.severity === 'error' ? <AlertTriangle size={16} /> : <AlertTriangle size={16} />}</span>
                <span>{finding.message}<small>{finding.nodeId || finding.edgeId ? 'Select on canvas' : 'General diagram check'}</small></span>
                {(finding.nodeId || finding.edgeId) && <span className="validation-jump">Locate</span>}
              </button>
            ))}</div>}
            <div className="validation-footer"><span>Checks: labels, connections, start/end nodes, decision branches.</span><button type="button" className="validation-close" onClick={() => setValidationOpen(false)}>Done</button></div>
          </section>
        </div>
      )}

      {shortcutsOpen && (
        <div className="shortcuts-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setShortcutsOpen(false) }}>
          <section className="shortcuts-dialog" role="dialog" aria-modal="true" aria-labelledby="shortcuts-title">
            <div className="shortcuts-dialog-header">
              <div><span className="shortcuts-kicker">EDITOR GUIDE</span><h2 id="shortcuts-title">Keyboard shortcuts</h2></div>
              <button type="button" className="icon-button" onClick={() => setShortcutsOpen(false)} aria-label="Close shortcuts"><X size={18} /></button>
            </div>
            <div className="shortcuts-list">
              {[['Save diagram', 'Ctrl / ⌘ + S'], ['Undo', 'Ctrl / ⌘ + Z'], ['Redo', 'Ctrl / ⌘ + Y'], ['Duplicate selected node', 'Ctrl / ⌘ + D'], ['Delete selected node', 'Delete / Backspace'], ['Show this guide', '?']].map(([label, keys]) => (
                <div className="shortcut-row" key={label}><span>{label}</span><kbd>{keys}</kbd></div>
              ))}
            </div>
            <p className="shortcuts-note">Shortcuts are disabled while typing in text fields. Save also works during normal editing.</p>
          </section>
        </div>
      )}
    </div>
  )
}
