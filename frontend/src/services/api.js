const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
).replace(/\/$/, '')

export async function request(path, options = {}) {
  const token = localStorage.getItem('flowforge_token')
  const headers = new Headers(options.headers || {})

  if (!(options.body instanceof FormData) && options.body !== undefined) {
    headers.set('Content-Type', 'application/json')
  }
  if (token) headers.set('Authorization', `Bearer ${token}`)

  let response
  try {
    response = await fetch(`${API_URL}${path}`, { ...options, headers })
  } catch {
    throw new Error('Cannot reach the FlowForge server. Check that the backend is running.')
  }

  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    if (
      response.status === 401 &&
      path !== '/auth/login' &&
      path !== '/auth/register'
    ) {
      localStorage.removeItem('flowforge_token')
      localStorage.removeItem('flowforge_user')
    }

    const error = new Error(data.message || 'Something went wrong. Please try again.')
    error.code = data.code
    error.status = response.status
    throw error
  }

  return data
}

export const generateDiagram = (prompt, sourceType = 'text', language = '') =>
  request('/diagrams/generate', {
    method: 'POST',
    body: JSON.stringify({ prompt, sourceType, language })
  })


// Folder API helpers used by the workspace organizer.
export const getFolders = () => request('/folders')

export const createFolder = (name, color = 'teal') =>
  request('/folders', {
    method: 'POST',
    body: JSON.stringify({ name, color })
  })

export const updateFolder = (folderId, changes) =>
  request(`/folders/${folderId}`, {
    method: 'PUT',
    body: JSON.stringify(changes)
  })

export const deleteFolder = folderId =>
  request(`/folders/${folderId}`, { method: 'DELETE' })

export const moveDiagramToFolder = (diagramId, folderId) =>
  request(`/diagrams/${diagramId}`, {
    method: 'PUT',
    body: JSON.stringify({ folder: folderId || null })
  })
