
const mongoose = require('mongoose')
const Diagram = require('../models/Diagram')
const Comment = require('../models/Comment')
const Notification = require('../models/Notification')
const User = require('../models/User')
const { publish } = require('../realtime/hub')

// Check whether the current user can access a diagram.
async function ownedDiagram(id, userId) {
  if (!mongoose.isValidObjectId(id)) return null

  return Diagram.findOne({
    _id: id,
    $or: [
      { owner: userId },
      { collaborators: userId }
    ]
  })
}

// Notifications are secondary operations.
// Their failure must never undo a successful comment or invitation.
async function createNotificationsSafely(notifications) {
  if (!notifications.length) return

  const results = await Promise.allSettled(
    notifications.map(item => Notification.create(item))
  )

  for (const result of results) {
    if (result.status === 'rejected') {
      console.error(
        'FlowForge notification creation failed:',
        result.reason?.message || result.reason
      )
      continue
    }

    const item = result.value

    try {
      publish([item.recipient], 'notification', {
        id: item._id,
        type: item.type,
        message: item.message,
        diagramId: item.diagram,
        createdAt: item.createdAt
      })
    } catch (error) {
      console.error('Notification publishing failed:', error.message)
    }
  }
}

// List comments belonging to a diagram.
async function listComments(req, res) {
  const diagram = await ownedDiagram(req.params.id, req.user._id)

  if (!diagram) {
    return res.status(404).json({
      message: 'Diagram not found.'
    })
  }

  const comments = await Comment.find({
    diagram: diagram._id
  })
    .populate('author', 'name email')
    .sort({ createdAt: 1 })
    .lean()

  return res.json({ comments })
}

// Create a comment or reply.
async function addComment(req, res) {
  const diagram = await ownedDiagram(req.params.id, req.user._id)

  if (!diagram) {
    return res.status(404).json({
      message: 'Diagram not found.'
    })
  }

  const body = String(req.body.body || '').trim()

  if (!body || body.length > 2000) {
    return res.status(400).json({
      message: 'Write a comment of up to 2,000 characters.'
    })
  }

  // Detect mentions written as @name@email.com.
  const emails = [
    ...new Set(
      (body.match(/@[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g) || [])
        .map(value => value.slice(1).toLowerCase())
    )
  ]

  const mentionedUsers = emails.length
    ? await User.find({
        email: { $in: emails }
      }).select('_id name')
    : []

  let parentComment = null

  if (req.body.parentComment) {
    parentComment = await Comment.findOne({
      _id: req.body.parentComment,
      diagram: diagram._id
    })

    if (!parentComment) {
      return res.status(404).json({
        message: 'Parent comment not found.'
      })
    }
  }

  // Save the actual comment first.
  const comment = await Comment.create({
    diagram: diagram._id,
    author: req.user._id,
    parentComment: parentComment?._id || null,
    body,
    mentions: mentionedUsers.map(user => user._id)
  })

  const populated = await Comment.findById(comment._id)
    .populate('author', 'name email')
    .lean()

  // Prepare notifications for diagram participants.
  const recipients = new Set([
    String(diagram.owner),
    ...(diagram.collaborators || []).map(user => String(user)),
    ...mentionedUsers.map(user => String(user._id))
  ])

  recipients.delete(String(req.user._id))

  const mentionedIds = new Set(
    mentionedUsers.map(user => String(user._id))
  )

  const actorName =
    req.user.name || req.user.email || 'A teammate'

  const notifications = [...recipients].map(recipient => {
    const isMention = mentionedIds.has(recipient)

    return {
      recipient,
      actor: req.user._id,
      diagram: diagram._id,
      type: isMention ? 'mention' : 'comment',
      message: `${actorName} ${
        isMention ? 'mentioned you in' : 'commented on'
      } “${diagram.title}”`.slice(0, 240)
    }
  })

  // Notification failures must not prevent comment submission.
  await createNotificationsSafely(notifications)

  // Publish the comment event independently.
  try {
    publish(
      [diagram.owner, ...(diagram.collaborators || [])],
      'comment.created',
      {
        comment: populated,
        diagramId: diagram._id
      }
    )
  } catch (error) {
    console.error('Comment event publishing failed:', error.message)
  }

  return res.status(201).json({
    comment: populated
  })
}

// Resolve or reopen a comment.
async function toggleComment(req, res) {
  const diagram = await ownedDiagram(req.params.id, req.user._id)

  if (!diagram) {
    return res.status(404).json({
      message: 'Diagram not found.'
    })
  }

  const comment = await Comment.findOne({
    _id: req.params.commentId,
    diagram: diagram._id
  })

  if (!comment) {
    return res.status(404).json({
      message: 'Comment not found.'
    })
  }

  comment.resolved = !comment.resolved
  await comment.save()

  return res.json({ comment })
}

// List notifications.
async function listNotifications(req, res) {
  const notifications = await Notification.find({
    recipient: req.user._id
  })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean()

  const unread = await Notification.countDocuments({
    recipient: req.user._id,
    readAt: null
  })

  return res.json({
    notifications,
    unread
  })
}

// Mark notifications as read.
async function markNotificationsRead(req, res) {
  const ids = Array.isArray(req.body.ids)
    ? req.body.ids.filter(mongoose.isValidObjectId)
    : []

  const filter = {
    recipient: req.user._id,
    readAt: null
  }

  if (ids.length) {
    filter._id = { $in: ids }
  }

  await Notification.updateMany(
    filter,
    { $set: { readAt: new Date() } }
  )

  return res.json({
    success: true
  })
}

// Invite an existing FlowForge user to collaborate.
async function inviteCollaborator(req, res) {
  const diagram = await Diagram.findOne({
    _id: req.params.id,
    owner: req.user._id
  })

  if (!diagram) {
    return res.status(404).json({
      message: 'Diagram not found or you are not its owner.'
    })
  }

  const email = String(req.body.email || '')
    .trim()
    .toLowerCase()

  if (!email) {
    return res.status(400).json({
      message: 'Enter a collaborator email address.'
    })
  }

  const collaborator = await User.findOne({
    email
  }).select('_id name email')

  if (!collaborator) {
    return res.status(404).json({
      message: 'That person does not have a FlowForge account yet.'
    })
  }

  if (String(collaborator._id) === String(req.user._id)) {
    return res.status(400).json({
      message: 'You already own this diagram.'
    })
  }

  // Avoid adding the same collaborator twice.
  const alreadyCollaborating = (diagram.collaborators || [])
    .some(id => String(id) === String(collaborator._id))

  if (!alreadyCollaborating) {
    diagram.collaborators.push(collaborator._id)
    await diagram.save()
  }

  // Invitation remains successful even if notification creation fails.
  await createNotificationsSafely([
    {
      recipient: collaborator._id,
      actor: req.user._id,
      diagram: diagram._id,
      type: 'share',
      message: `${req.user.name || 'A teammate'} invited you to collaborate on “${diagram.title}”`.slice(0, 240)
    }
  ])

  try {
    publish(
      [collaborator._id],
      'collaboration.invited',
      {
        diagramId: diagram._id,
        title: diagram.title
      }
    )
  } catch (error) {
    console.error('Collaboration event publishing failed:', error.message)
  }

  return res.json({
    collaborator,
    collaborators: diagram.collaborators
  })
}

// Workspace analytics.
async function getAnalytics(req, res) {
  const diagrams = await Diagram.find({
    owner: req.user._id
  })
    .select('nodes edges createdAt updatedAt isShared category')
    .lean()

  const comments = await Comment.countDocuments({
    diagram: {
      $in: diagrams.map(item => item._id)
    }
  })

  const activity = await Diagram.aggregate([
    {
      $match: {
        owner: req.user._id,
        updatedAt: {
          $gte: new Date(Date.now() - 6 * 86400000)
        }
      }
    },
    {
      $group: {
        _id: {
          $dateToString: {
            format: '%Y-%m-%d',
            date: '$updatedAt'
          }
        },
        count: { $sum: 1 }
      }
    },
    {
      $sort: { _id: 1 }
    }
  ])

  return res.json({
    analytics: {
      diagrams: diagrams.length,
      nodes: diagrams.reduce(
        (sum, item) => sum + (item.nodes?.length || 0),
        0
      ),
      connectors: diagrams.reduce(
        (sum, item) => sum + (item.edges?.length || 0),
        0
      ),
      shared: diagrams.filter(item => item.isShared).length,
      comments,
      activity
    }
  })
}

const handlers = {
  listComments,
  addComment,
  toggleComment,
  listNotifications,
  markNotificationsRead,
  getAnalytics,
  inviteCollaborator
}

module.exports = Object.fromEntries(
  Object.entries(handlers).map(([name, handler]) => [
    name,
    (req, res, next) =>
      Promise.resolve(handler(req, res, next)).catch(next)
  ])
)
