const clients = new Map()

function subscribe(userId, response) {
  const key = String(userId)
  if (!clients.has(key)) clients.set(key, new Set())
  clients.get(key).add(response)
  response.write(`event: connected\ndata: ${JSON.stringify({ connected: true })}\n\n`)
  return () => {
    const group = clients.get(key)
    if (!group) return
    group.delete(response)
    if (!group.size) clients.delete(key)
  }
}

function publish(userIds, event, payload) {
  for (const userId of new Set((userIds || []).filter(Boolean).map(String))) {
    const group = clients.get(userId)
    if (!group) continue
    const packet = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`
    for (const response of group) response.write(packet)
  }
}

module.exports = { subscribe, publish }
