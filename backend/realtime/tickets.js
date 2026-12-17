const crypto = require('crypto')
const tickets = new Map()
function issueTicket(userId) {
  const ticket = crypto.randomBytes(24).toString('hex')
  tickets.set(ticket, { userId: String(userId), expiresAt: Date.now() + 60_000 })
  return ticket
}
function consumeTicket(ticket) {
  const entry = tickets.get(ticket)
  tickets.delete(ticket)
  if (!entry || entry.expiresAt < Date.now()) return null
  return entry.userId
}
module.exports = { issueTicket, consumeTicket }
