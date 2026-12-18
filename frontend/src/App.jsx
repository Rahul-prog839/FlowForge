
import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import Landing from './pages/Landing'
import Legal from './pages/Legal'
import Auth from './pages/Auth'
import ResetPassword from './pages/ResetPassword'
import Dashboard from './pages/Dashboard'
import Editor from './pages/Editor'
import Generator from './pages/Generator'
import Templates from './pages/Templates'
import About from './pages/About'
import MyDiagrams from './pages/MyDiagrams'
import Projects from './pages/Projects'
import SharedDiagram from './pages/SharedDiagram'
import AccountSettings from './pages/AccountSettings'
import WorkspaceHub from './pages/WorkspaceHub'
import Comments from './pages/Comments'
import VersionHistory from './pages/VersionHistory'

function Protected({ children }) {
  const { isAuthenticated, loading } = useAuth()

  if (loading) {
    return <div className="auth-loading">Checking your session…</div>
  }

  return isAuthenticated ? children : <Navigate to="/signin" replace />
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/about" element={<About />} />
      <Route path="/terms" element={<Legal />} />
      <Route path="/privacy" element={<Legal />} />
      <Route path="/cookies" element={<Legal />} />

      {/* Authentication */}
      <Route path="/signin" element={<Auth />} />
      <Route path="/signup" element={<Auth />} />
      <Route path="/forgot" element={<Auth />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      <Route path="/shared/:token" element={<SharedDiagram />} />

      {/* Protected workspace */}
      <Route path="/app" element={<Protected><Dashboard /></Protected>} />
      <Route path="/app/settings" element={<Protected><AccountSettings /></Protected>} />
      <Route path="/app/analytics" element={<Protected><WorkspaceHub mode="analytics" /></Protected>} />
      <Route path="/app/notifications" element={<Protected><WorkspaceHub mode="notifications" /></Protected>} />
      <Route path="/app/comments" element={<Protected><Comments /></Protected>} />
      <Route path="/app/versions" element={<Protected><VersionHistory /></Protected>} />
      <Route path="/app/projects" element={<Protected><Projects /></Protected>} />
      <Route path="/app/diagrams" element={<Protected><MyDiagrams /></Protected>} />
      <Route path="/app/editor" element={<Protected><Editor /></Protected>} />
      <Route path="/app/editor/:id" element={<Protected><Editor /></Protected>} />
      <Route path="/app/generate" element={<Protected><Generator /></Protected>} />
      <Route path="/app/templates" element={<Protected><Templates /></Protected>} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
