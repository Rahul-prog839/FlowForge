import { useEffect, useMemo, useState } from 'react'
import { AlertCircle, ArrowLeft, LoaderCircle, Workflow } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { Background, Controls, Handle, MiniMap, Position, ReactFlow } from '@xyflow/react'
import Brand from '../components/Brand'
import { request } from '../services/api'

function SharedFlowNode({ data }) {
  return (
    <>
      <Handle type="target" position={Position.Top} className="flow-handle" />
      <div className={`custom-node node-${data.kind || 'process'}`}>
        <span>{data.label}</span>
      </div>
      <Handle type="source" position={Position.Bottom} className="flow-handle" />
    </>
  )
}

export default function SharedDiagram() {
  const { token } = useParams()
  const [diagram, setDiagram] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const nodeTypes = useMemo(
    () => ({ default: SharedFlowNode, input: SharedFlowNode, output: SharedFlowNode }),
    []
  )

  useEffect(() => {
    let active = true

    async function loadSharedDiagram() {
      setLoading(true)
      setError('')
      try {
        const result = await request(`/diagrams/shared/${encodeURIComponent(token)}`)
        if (active) setDiagram(result.diagram)
      } catch (requestError) {
        if (active) setError(requestError.message || 'This sharing link is unavailable.')
      } finally {
        if (active) setLoading(false)
      }
    }

    loadSharedDiagram()
    return () => { active = false }
  }, [token])

  if (loading) {
    return (
      <main className="shared-page-state">
        <LoaderCircle className="shared-loading-icon" size={28} />
        <p>Loading shared diagram...</p>
      </main>
    )
  }

  if (error || !diagram) {
    return (
      <main className="shared-page-state">
        <div className="shared-state-icon"><AlertCircle size={24} /></div>
        <h1>Diagram unavailable</h1>
        <p>{error || 'This sharing link is invalid or has been disabled.'}</p>
        <Link className="button button-teal" to="/">Go to FlowForge</Link>
      </main>
    )
  }

  return (
    <div className="shared-diagram-page">
      <header className="shared-diagram-header">
        <div className="shared-diagram-brand">
          <Brand />
          <span className="shared-readonly-label">SHARED VIEW · READ ONLY</span>
        </div>
        <Link to="/" className="shared-back-link">
          <ArrowLeft size={16} /> FlowForge home
        </Link>
      </header>

      <section className="shared-diagram-heading">
        <div>
          <span className="shared-kicker"><Workflow size={14} /> SHARED DIAGRAM</span>
          <h1>{diagram.title}</h1>
          {diagram.description && <p>{diagram.description}</p>}
        </div>
        <span className="shared-view-badge">View only</span>
      </section>

      <main className="shared-diagram-canvas">
        <ReactFlow
          nodes={diagram.nodes || []}
          edges={diagram.edges || []}
          nodeTypes={nodeTypes}
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          edgesFocusable={false}
          nodesFocusable={false}
          fitView
        >
          <Background color="#dce3df" gap={22} size={1} />
          <Controls showInteractive={false} />
          <MiniMap pannable zoomable />
        </ReactFlow>
      </main>
      <footer className="shared-diagram-footer">
        This diagram was shared with you using FlowForge.
      </footer>
    </div>
  )
}
