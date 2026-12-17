import { ArrowLeft } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'

/** Icon-only navigation control. The label is intentionally not rendered. */
export default function BackButton({ fallback = '/app', className = 'back-button', ariaLabel = 'Go back' }) {
  const navigate = useNavigate()
  const location = useLocation()

  const goBack = () => {
    if (location.key && location.key !== 'default') navigate(-1)
    else navigate(fallback, { replace: true })
  }

  return (
    <button type="button" className={className} onClick={goBack} aria-label={ariaLabel} title={ariaLabel}>
      <ArrowLeft size={19} />
    </button>
  )
}
