const router = require('express').Router()
const protect = require('../middleware/auth')
const { subscribe } = require('../realtime/hub')
const { issueTicket, consumeTicket } = require('../realtime/tickets')

router.get('/ticket', protect, (req, res) => res.json({ ticket: issueTicket(req.user._id) }))
router.get('/', (req, res) => {
  const userId = consumeTicket(String(req.query.ticket || ''))
  if (!userId) return res.sendStatus(401)
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' })
  res.flushHeaders?.()
  const unsubscribe = subscribe(userId, res)
  const heartbeat = setInterval(() => res.write(': heartbeat\n\n'), 25000)
  req.on('close', () => { clearInterval(heartbeat); unsubscribe() })
})
module.exports = router
