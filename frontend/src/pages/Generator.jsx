import { useMemo, useState } from 'react'
import {
  ArrowRight,
  Braces,
  CheckCircle2,
  Code2,
  FileText,
  LockKeyhole,
  Sparkles
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import WorkspaceShell from '../components/WorkspaceShell'
import { generateDiagram } from '../services/api'

const examples = [
  ['Release approval', 'A developer submits a release. Run automated tests. If tests pass, request manager approval and deploy. If tests fail, return the build for fixes.'],
  ['Support triage', 'A customer submits a support ticket. Classify urgency. Route critical issues to on-call support and other issues to the appropriate queue.'],
  ['Invoice routing', 'Receive an invoice, validate vendor details, check the amount, request approval when needed, then schedule payment.']
]

const codeSamples = {
  Java: `public class Login {\n  public static void main(String[] args) {\n    if (isValid()) {\n      openDashboard();\n    } else {\n      showError();\n    }\n  }\n}`,
  Python: `def process_order(order):\n    if not order:\n        return "Invalid order"\n    if order.stock_available:\n        return "Process payment"\n    return "Notify customer"`,
  JavaScript: `function processOrder(order) {\n  if (!order) return "Invalid order";\n  if (order.stockAvailable) return "Process payment";\n  return "Notify customer";\n}`,
  Pseudocode: `START\nINPUT user age\nIF age >= 18 THEN\n  DISPLAY "Eligible"\nELSE\n  DISPLAY "Not eligible"\nEND IF\nSTOP`
}

function getNodeKind(node) {
  return node?.data?.kind || node?.type || 'process'
}

function getNodeSize(node) {
  return {
    width: Number(node?.data?.style?.width || node?.style?.width || node?.width || 180),
    height: Number(node?.data?.style?.height || node?.style?.height || node?.height || 64)
  }
}

function Preview({ diagram }) {
  const nodes = diagram?.nodes || []
  const edges = diagram?.edges || []

  if (!nodes.length) {
    return (
      <div className="ff-ai-preview-empty">
        <Sparkles size={28} />
        <b>Your generated flowchart will appear here</b>
        <span>Describe a process and generate a diagram to preview it.</span>
      </div>
    )
  }

  const positioned = nodes.map((node, index) => ({
    node,
    index,
    x: Number.isFinite(node?.position?.x) ? node.position.x : (index % 3) * 220,
    y: Number.isFinite(node?.position?.y) ? node.position.y : Math.floor(index / 3) * 130,
    ...getNodeSize(node)
  }))

  const minX = Math.min(...positioned.map(item => item.x))
  const minY = Math.min(...positioned.map(item => item.y))
  const maxX = Math.max(...positioned.map(item => item.x + item.width))
  const maxY = Math.max(...positioned.map(item => item.y + item.height))
  const sourceWidth = Math.max(1, maxX - minX)
  const sourceHeight = Math.max(1, maxY - minY)
  const scale = Math.min(850 / sourceWidth, 470 / sourceHeight, 1.25)
  const layout = diagram?.layout || 'TB'

  const rendered = positioned.map(item => ({
    ...item,
    px: 75 + (item.x - minX) * scale,
    py: 65 + (item.y - minY) * scale,
    pw: item.width * scale,
    ph: item.height * scale
  }))
  const byId = new Map(rendered.map(item => [item.node.id, item]))

  const paths = edges.map((edge, index) => {
    const source = byId.get(edge.source)
    const target = byId.get(edge.target)
    if (!source || !target) return null

    const dx = (target.px + target.pw / 2) - (source.px + source.pw / 2)
    const dy = (target.py + target.ph / 2) - (source.py + source.ph / 2)
    let sx, sy, tx, ty, d

    if (layout === 'LR' || layout === 'RL' || Math.abs(dx) > Math.abs(dy) * 1.15) {
      const forward = dx >= 0
      sx = forward ? source.px + source.pw : source.px
      sy = source.py + source.ph / 2
      tx = forward ? target.px : target.px + target.pw
      ty = target.py + target.ph / 2
      const bend = Math.max(24, Math.abs(tx - sx) * 0.42)
      d = `M ${sx} ${sy} C ${sx + (forward ? bend : -bend)} ${sy}, ${tx - (forward ? bend : -bend)} ${ty}, ${tx} ${ty}`
    } else {
      const forward = dy >= 0
      sx = source.px + source.pw / 2
      sy = forward ? source.py + source.ph : source.py
      tx = target.px + target.pw / 2
      ty = forward ? target.py : target.py + target.ph
      const bend = Math.max(22, Math.abs(ty - sy) * 0.42)
      d = `M ${sx} ${sy} C ${sx} ${sy + (forward ? bend : -bend)}, ${tx} ${ty - (forward ? bend : -bend)}, ${tx} ${ty}`
    }

    const label = edge.label || edge.data?.label
    return (
      <g key={edge.id || index}>
        <path d={d} fill="none" stroke="#83b9aa" strokeWidth="2" opacity=".9" markerEnd="url(#ff-preview-arrow)" />
        {label && <text x={(sx + tx) / 2} y={(sy + ty) / 2 - 7} className="ff-ai-preview-edge-label">{String(label).slice(0, 24)}</text>}
      </g>
    )
  })

  return (
    <div className="ff-ai-flow-preview ff-ai-flow-preview-real">
      <svg className="ff-ai-preview-svg" viewBox="0 0 1000 620" role="img" aria-label={`${nodes.length} node flowchart preview`} preserveAspectRatio="xMidYMid meet">
        <defs>
          <pattern id="ff-preview-grid" width="22" height="22" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="1" fill="#78958e" opacity=".34" />
          </pattern>
          <marker id="ff-preview-arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto" markerUnits="strokeWidth">
            <path d="M0,0 L0,6 L7,3 z" fill="#83b9aa" />
          </marker>
        </defs>
        <rect width="1000" height="620" fill="url(#ff-preview-grid)" />
        {paths}
        {rendered.map(({ node, index, px, py, pw, ph }) => {
          const kind = getNodeKind(node)
          const label = node?.data?.label || node?.data?.title || node?.label || 'Step'
          const style = node?.data?.style || node?.style || {}
          return (
            <foreignObject key={node.id || index} x={px} y={py} width={pw} height={ph}>
              <div xmlns="http://www.w3.org/1999/xhtml" className={`ff-ai-preview-node-shape ff-ai-preview-${kind}`} style={{ background: style.backgroundColor || undefined, borderColor: style.borderColor || undefined, color: style.color || undefined, fontSize: `${Math.max(9, Math.min(15, (style.fontSize || 13) * scale))}px` }}>
                <span>{label}</span>
              </div>
            </foreignObject>
          )
        })}
      </svg>
      <span className="ff-ai-preview-count">{nodes.length} nodes · {edges.length} connectors</span>
    </div>
  )
}

export default function Generator() {
  const [prompt, setPrompt] = useState('')
  const [sourceType, setSourceType] = useState('text')
  const [language, setLanguage] = useState('Java')
  const [layout, setLayout] = useState('TB')
  const [loading, setLoading] = useState(false)
  const [generated, setGenerated] = useState(null)
  const navigate = useNavigate()
  const count = useMemo(() => prompt.length, [prompt])

  const chooseSource = nextSource => {
    setSourceType(nextSource)
    setPrompt('')
  }

  const submit = async () => {
    if (prompt.trim().length < 12) {
      toast.error(sourceType === 'code'
        ? 'Paste at least 12 characters of code or pseudocode.'
        : 'Add more detail so the AI can map the workflow.')
      return
    }

    setLoading(true)
    try {
      const result = await generateDiagram(
        prompt.trim(),
        sourceType,
        sourceType === 'code' ? language : undefined
      )

      if (!result?.diagram?.nodes?.length) {
        throw new Error('The AI did not return a usable flowchart. Please try again.')
      }

      const diagram = { ...result.diagram, layout }
      setGenerated(diagram)
      localStorage.setItem('flowforge_generated', JSON.stringify(diagram))
      localStorage.removeItem('flowforge_draft')
      toast.success('Flowchart generated. Review the preview, then open the editor.')
    } catch (error) {
      toast.error(error.message || 'Unable to generate your flowchart.')
    } finally {
      setLoading(false)
    }
  }

  const loadExample = item => {
    setSourceType('text')
    setPrompt(item[1])
  }

  const openEditor = () => {
    if (!generated) return
    localStorage.setItem('flowforge_generated', JSON.stringify(generated))
    navigate('/app/editor')
  }

  return (
    <WorkspaceShell title="AI Generator" eyebrow="FLOWFORGE AI" showHeading={false}>
      <div className="ff-generator-heading">
        <span className="ff-eyebrow">FLOWFORGE AI</span>
        <h1>AI Diagram Generator</h1>
        <p>Describe a workflow and turn it into an editable flowchart.</p>
      </div>

      <div className="ff-generator-layout">
        <section className="ff-panel ff-generator-form">
          <div className="ff-generator-card-heading">
            <span><Sparkles size={18} /></span>
            <div>
              <h2>Describe your workflow</h2>
              <p>Include the steps and what decisions change the path.</p>
            </div>
          </div>

          <div className="ff-source-tabs" role="tablist" aria-label="Generation mode">
            <button type="button" role="tab" aria-selected={sourceType === 'text'} className={sourceType === 'text' ? 'active' : ''} onClick={() => chooseSource('text')}>
              <FileText size={15} /> Workflow prompt
            </button>
            <button type="button" role="tab" aria-selected={sourceType === 'code'} className={sourceType === 'code' ? 'active' : ''} onClick={() => chooseSource('code')}>
              <Code2 size={15} /> Code to flowchart
            </button>
          </div>

          {sourceType === 'code' && (
            <div className="ff-code-options">
              <label><Braces size={15} /> Language
                <select value={language} onChange={event => setLanguage(event.target.value)} disabled={loading}>
                  {Object.keys(codeSamples).map(item => <option key={item} value={item}>{item}</option>)}
                </select>
              </label>
              <button type="button" onClick={() => setPrompt(codeSamples[language])} disabled={loading}>Load example</button>
            </div>
          )}

          <label className="ff-prompt-label">
            {sourceType === 'code' ? 'SOURCE CODE' : 'WORKFLOW PROMPT'}
            <textarea
              value={prompt}
              onChange={event => setPrompt(event.target.value)}
              rows={sourceType === 'code' ? 12 : 8}
              maxLength={12000}
              disabled={loading}
              spellCheck={sourceType !== 'code'}
              placeholder={sourceType === 'code'
                ? `Paste ${language} code here. FlowForge will identify conditions, loops and execution paths…`
                : 'Map customer onboarding. Start when a new customer signs up, validate their intake form. If the profile is complete, create their workspace and finish onboarding. If information is missing, request it and validate again.'}
            />
          </label>

          <div className="ff-prompt-meta">
            <span>{count.toLocaleString()} / 12,000</span>
            <span>Be specific about decision branches.</span>
          </div>

          <div className="ff-generator-options">
            <label>Diagram type
              <select defaultValue="Flowchart" disabled={loading}>
                <option>Flowchart</option>
                <option>Process map</option>
              </select>
            </label>
            <label>Layout direction
              <select value={layout} onChange={event => setLayout(event.target.value)} disabled={loading}>
                <option value="TB">Top to bottom</option>
                <option value="LR">Left to right</option>
                <option value="BT">Bottom to top</option>
                <option value="RL">Right to left</option>
              </select>
            </label>
          </div>

          <button className="ff-generator-submit" type="button" onClick={submit} disabled={loading}>
            <Sparkles size={16} />{loading ? 'Generating diagram…' : 'Generate diagram'}
          </button>
          <div className="ff-generator-privacy"><LockKeyhole size={12} /> Prompts stay within your workspace.</div>
        </section>

        <section className="ff-panel ff-generator-preview-panel">
          <div className="ff-generator-preview-heading">
            <div>
              <h2>Generated preview</h2>
              <p>{generated?.title || 'Your flowchart will appear here'}</p>
            </div>
            {generated && <span className="ff-status-pill">READY TO EDIT</span>}
          </div>
          <Preview diagram={generated} />
          <div className="ff-generator-preview-footer">
            <span>{generated ? `${generated.nodes?.length || 0} nodes · ${generated.edges?.length || 0} connectors` : 'Preview will update after generation'}</span>
            <button className="ff-new-button" type="button" disabled={!generated} onClick={openEditor}>Open in editor <ArrowRight size={15} /></button>
          </div>
        </section>
      </div>

      <section className="ff-ai-tip">
        <span><CheckCircle2 size={17} /></span>
        <div><b>Get a better first draft</b><p>Name the starting event, include each decision, and say what happens on both paths.</p></div>
        <small>QUICK TIP</small>
      </section>

      <section className="ff-ai-examples">
        <div><span className="ff-eyebrow">TRY AN EXAMPLE</span><h2>Start with a workflow</h2></div>
        <div>{examples.map(item => <button type="button" key={item[0]} onClick={() => loadExample(item)}>{item[0]}<ArrowRight size={14} /></button>)}</div>
      </section>
    </WorkspaceShell>
  )
}
