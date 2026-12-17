import { Workflow } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function Brand({ light = false }) {
  return <Link to="/" className={`brand ${light ? 'brand-light' : ''}`}><span className="brand-mark"><Workflow size={19} strokeWidth={2.4} /></span><span>flowforge</span></Link>
}
