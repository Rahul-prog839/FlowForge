import {
  ArrowRight,
  GitBranch,
  ShoppingBag,
  ShieldCheck,
  Workflow,
  Search,
  X,
  Eye,
  Layers3,
  FileText,
  Users,
  CreditCard,
  Truck,
  UserPlus,
  CheckCircle2
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useMemo, useState } from 'react'
import WorkspaceShell from '../components/WorkspaceShell'

const makeNode = (id, label, kind, x, y, type) => ({
  id,
  ...(type ? { type } : {}),
  position: { x, y },
  data: { label, kind }
})

const templates = [
  {
    id: 'customer-order',
    title: 'Customer order journey',
    category: 'Business process',
    description: 'Map an order from checkout through payment, fulfilment and delivery.',
    icon: ShoppingBag,
    tone: 'mint',
    nodes: [
      makeNode('start', 'Customer places order', 'start', 260, 20, 'input'),
      makeNode('payment', 'Process payment', 'process', 260, 130),
      makeNode('paid', 'Payment successful?', 'decision', 260, 245),
      makeNode('retry', 'Request another payment method', 'process', 30, 390),
      makeNode('pack', 'Prepare and pack order', 'process', 470, 390),
      makeNode('ship', 'Ship order', 'process', 470, 510),
      makeNode('end', 'Order delivered', 'end', 470, 630, 'output')
    ],
    edges: [
      { id: 'e1', source: 'start', target: 'payment', animated: true },
      { id: 'e2', source: 'payment', target: 'paid' },
      { id: 'e3', source: 'paid', target: 'retry', label: 'No' },
      { id: 'e4', source: 'paid', target: 'pack', label: 'Yes' },
      { id: 'e5', source: 'pack', target: 'ship' },
      { id: 'e6', source: 'ship', target: 'end' }
    ]
  },
  {
    id: 'decision-workflow',
    title: 'Decision workflow',
    category: 'Operations',
    description: 'Route a submitted request through validation, approval and follow-up.',
    icon: GitBranch,
    tone: 'peach',
    nodes: [
      makeNode('start', 'Request submitted', 'start', 260, 20, 'input'),
      makeNode('validate', 'Validate request', 'process', 260, 130),
      makeNode('complete', 'Information complete?', 'decision', 260, 245),
      makeNode('missing', 'Ask for missing information', 'process', 20, 390),
      makeNode('approve', 'Manager review', 'process', 470, 390),
      makeNode('decision', 'Approved?', 'decision', 470, 510),
      makeNode('reject', 'Notify requester', 'process', 220, 650),
      makeNode('done', 'Complete request', 'end', 600, 650, 'output')
    ],
    edges: [
      { id: 'e1', source: 'start', target: 'validate', animated: true },
      { id: 'e2', source: 'validate', target: 'complete' },
      { id: 'e3', source: 'complete', target: 'missing', label: 'No' },
      { id: 'e4', source: 'complete', target: 'approve', label: 'Yes' },
      { id: 'e5', source: 'approve', target: 'decision' },
      { id: 'e6', source: 'decision', target: 'reject', label: 'No' },
      { id: 'e7', source: 'decision', target: 'done', label: 'Yes' }
    ]
  },
  {
    id: 'account-signin',
    title: 'Account sign-in',
    category: 'System workflow',
    description: 'Outline a secure sign-in process with credential and access checks.',
    icon: ShieldCheck,
    tone: 'lavender',
    nodes: [
      makeNode('start', 'User opens sign-in', 'start', 260, 20, 'input'),
      makeNode('credentials', 'Enter email and password', 'process', 260, 130),
      makeNode('valid', 'Credentials valid?', 'decision', 260, 245),
      makeNode('error', 'Show sign-in error', 'process', 20, 390),
      makeNode('access', 'Check account access', 'process', 470, 390),
      makeNode('allowed', 'Account active?', 'decision', 470, 510),
      makeNode('blocked', 'Show account restriction', 'process', 220, 650),
      makeNode('end', 'Open dashboard', 'end', 600, 650, 'output')
    ],
    edges: [
      { id: 'e1', source: 'start', target: 'credentials', animated: true },
      { id: 'e2', source: 'credentials', target: 'valid' },
      { id: 'e3', source: 'valid', target: 'error', label: 'No' },
      { id: 'e4', source: 'valid', target: 'access', label: 'Yes' },
      { id: 'e5', source: 'access', target: 'allowed' },
      { id: 'e6', source: 'allowed', target: 'blocked', label: 'No' },
      { id: 'e7', source: 'allowed', target: 'end', label: 'Yes' }
    ]
  },
  {
    id: 'employee-onboarding',
    title: 'Employee onboarding',
    category: 'People',
    description: 'Coordinate the key steps from offer acceptance to a new starter’s first day.',
    icon: Users,
    tone: 'blue',
    nodes: [
      makeNode('start', 'Offer accepted', 'start', 260, 20, 'input'),
      makeNode('paperwork', 'Collect employee details', 'process', 260, 130),
      makeNode('documents', 'Verify documents', 'process', 260, 245),
      makeNode('setup', 'Prepare accounts and equipment', 'process', 260, 360),
      makeNode('orientation', 'Run orientation', 'process', 260, 475),
      makeNode('end', 'Onboarding complete', 'end', 260, 590, 'output')
    ],
    edges: [
      { id: 'e1', source: 'start', target: 'paperwork', animated: true },
      { id: 'e2', source: 'paperwork', target: 'documents' },
      { id: 'e3', source: 'documents', target: 'setup' },
      { id: 'e4', source: 'setup', target: 'orientation' },
      { id: 'e5', source: 'orientation', target: 'end' }
    ]
  },
  {
    id: 'refund-process',
    title: 'Payment and refund',
    category: 'Business process',
    description: 'Track a refund request from submission through eligibility and payment reversal.',
    icon: CreditCard,
    tone: 'peach',
    nodes: [
      makeNode('start', 'Refund requested', 'start', 260, 20, 'input'),
      makeNode('lookup', 'Find original transaction', 'process', 260, 130),
      makeNode('eligible', 'Eligible for refund?', 'decision', 260, 245),
      makeNode('decline', 'Explain refund rejection', 'process', 20, 390),
      makeNode('authorize', 'Authorize refund', 'process', 470, 390),
      makeNode('process', 'Reverse payment', 'process', 470, 510),
      makeNode('end', 'Refund completed', 'end', 470, 630, 'output')
    ],
    edges: [
      { id: 'e1', source: 'start', target: 'lookup', animated: true },
      { id: 'e2', source: 'lookup', target: 'eligible' },
      { id: 'e3', source: 'eligible', target: 'decline', label: 'No' },
      { id: 'e4', source: 'eligible', target: 'authorize', label: 'Yes' },
      { id: 'e5', source: 'authorize', target: 'process' },
      { id: 'e6', source: 'process', target: 'end' }
    ]
  },
  {
    id: 'delivery-process',
    title: 'Delivery tracking',
    category: 'Logistics',
    description: 'Show the hand-off from warehouse dispatch to successful delivery.',
    icon: Truck,
    tone: 'mint',
    nodes: [
      makeNode('start', 'Order packed', 'start', 260, 20, 'input'),
      makeNode('dispatch', 'Dispatch shipment', 'process', 260, 130),
      makeNode('transit', 'Shipment in transit', 'process', 260, 245),
      makeNode('delivered', 'Delivered successfully?', 'decision', 260, 360),
      makeNode('exception', 'Investigate delivery issue', 'process', 20, 510),
      makeNode('confirm', 'Confirm receipt', 'process', 470, 510),
      makeNode('end', 'Close delivery', 'end', 470, 630, 'output')
    ],
    edges: [
      { id: 'e1', source: 'start', target: 'dispatch', animated: true },
      { id: 'e2', source: 'dispatch', target: 'transit' },
      { id: 'e3', source: 'transit', target: 'delivered' },
      { id: 'e4', source: 'delivered', target: 'exception', label: 'No' },
      { id: 'e5', source: 'delivered', target: 'confirm', label: 'Yes' },
      { id: 'e6', source: 'confirm', target: 'end' }
    ]
  }
]

const categories = ['All templates', ...new Set(templates.map(template => template.category))]

export default function Templates() {
  const navigate = useNavigate()
  const [activeCategory, setActiveCategory] = useState('All templates')
  const [search, setSearch] = useState('')
  const [selectedTemplate, setSelectedTemplate] = useState(null)

  const filteredTemplates = useMemo(() => {
    const query = search.trim().toLowerCase()
    return templates.filter(template => {
      const matchesCategory =
        activeCategory === 'All templates' || template.category === activeCategory
      const matchesSearch =
        !query ||
        `${template.title} ${template.category} ${template.description}`
          .toLowerCase()
          .includes(query)
      return matchesCategory && matchesSearch
    })
  }, [activeCategory, search])

  const useTemplate = template => {
    localStorage.setItem(
      'flowforge_generated',
      JSON.stringify({
        title: template.title,
        nodes: template.nodes,
        edges: template.edges
      })
    )
    localStorage.removeItem('flowforge_draft')
    navigate('/app/editor')
  }

  return (
    <WorkspaceShell title="Templates" eyebrow="TEMPLATES LIBRARY" showHeading={false}>
      <div className="ff-templates-page">
        <div className="ff-templates-hero">
          <div>
            <span className="ff-eyebrow">TEMPLATES LIBRARY</span>
            <h1>Start with a template.</h1>
            <p>Choose a proven structure, then make it your own.</p>
          </div>
          <div className="ff-templates-count"><strong>{templates.length}</strong><span>ready-to-use templates</span></div>
        </div>

        <div className="ff-templates-search-wrap">
          <Search size={19} />
          <input
            type="search"
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder="Search templates..."
            aria-label="Search templates"
          />
          {search && <button type="button" onClick={() => setSearch('')} aria-label="Clear search"><X size={16}/></button>}
        </div>

        <div className="ff-template-categories" aria-label="Filter templates by category">
          {categories.map(category => (
            <button type="button" key={category}
              className={activeCategory === category ? 'active' : ''}
              onClick={() => setActiveCategory(category)}>{category}</button>
          ))}
        </div>

        <div className="ff-templates-results-head">
          <div><h2>Explore templates</h2><p>{filteredTemplates.length} {filteredTemplates.length === 1 ? 'template' : 'templates'} available</p></div>
        </div>

        {filteredTemplates.length ? (
          <div className="ff-template-grid">
            {filteredTemplates.map(template => {
              const Icon = template.icon
              return (
                <article className="ff-template-card" key={template.id}>
                  <button type="button" className={`ff-template-art ${template.tone}`} onClick={() => setSelectedTemplate(template)} aria-label={`Preview ${template.title}`}>
                    <Icon size={34}/><span><Eye size={14}/> Preview</span>
                  </button>
                  <div className="ff-template-card-body">
                    <div className="ff-template-title-row"><h3>{template.title}</h3><small>{template.nodes.length} steps</small></div>
                    <p className="ff-template-category">{template.category}</p>
                    <p className="ff-template-description">{template.description}</p>
                    <div className="ff-template-card-actions">
                      <button type="button" className="ff-template-preview-btn" onClick={() => setSelectedTemplate(template)}><Eye size={15}/> Preview</button>
                      <button type="button" className="ff-template-use-btn" onClick={() => useTemplate(template)}>Use template <ArrowRight size={15}/></button>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        ) : (
          <div className="ff-template-empty"><Search size={26}/><h3>No templates found</h3><p>Try another search term or choose a different category.</p><button type="button" onClick={() => { setSearch(''); setActiveCategory('All templates') }}>Clear filters</button></div>
        )}
      </div>

      {selectedTemplate && (
        <div className="template-modal-backdrop" role="presentation" onMouseDown={event => {
          if (event.target === event.currentTarget) setSelectedTemplate(null)
        }}>
          <section className="template-preview-modal" role="dialog" aria-modal="true" aria-labelledby="template-preview-title">
            <div className="template-modal-header">
              <div>
                <div className="eyebrow">TEMPLATE PREVIEW</div>
                <h2 id="template-preview-title">{selectedTemplate.title}</h2>
                <p>{selectedTemplate.description}</p>
              </div>
              <button type="button" className="template-modal-close" onClick={() => setSelectedTemplate(null)} aria-label="Close preview">
                <X size={20} />
              </button>
            </div>
            <div className="template-preview-content">
              <div className="template-preview-summary">
                <span><Layers3 size={15} /> {selectedTemplate.nodes.length} shapes</span>
                <span><GitBranch size={15} /> {selectedTemplate.edges.length} connectors</span>
                <span><CheckCircle2 size={15} /> Editable in FlowForge</span>
              </div>
              <div className="template-flow-preview">
                {selectedTemplate.nodes.map((node, index) => (
                  <div className="template-flow-step-wrap" key={node.id}>
                    <div className={`template-flow-step ${node.data.kind === 'decision' ? 'decision' : ''} ${node.data.kind === 'start' || node.data.kind === 'end' ? 'terminal' : ''}`}>
                      <span>{node.data.label}</span>
                    </div>
                    {index < selectedTemplate.nodes.length - 1 && <ArrowRight className="template-flow-arrow" size={17} />}
                  </div>
                ))}
              </div>
              <p className="template-preview-note">This is a simplified overview. You can rearrange shapes, edit labels and add connectors in the editor.</p>
            </div>
            <div className="template-modal-footer">
              <button type="button" className="template-secondary-action" onClick={() => setSelectedTemplate(null)}>Close preview</button>
              <button type="button" className="template-primary-action" onClick={() => useTemplate(selectedTemplate)}>
                Use this template <ArrowRight size={16} />
              </button>
            </div>
          </section>
        </div>
      )}
    </WorkspaceShell>
  )
}
