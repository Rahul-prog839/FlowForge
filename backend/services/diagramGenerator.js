const allowedKinds = new Set(['start', 'end', 'process', 'decision', 'input'])

const MAX_RETRIES = 3
const INITIAL_RETRY_DELAY_MS = 2000

function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

function getErrorDetails(error) {
  const status = Number(
    error?.status ||
    error?.code ||
    error?.response?.status ||
    error?.error?.code
  )

  const message = [
    error?.message,
    error?.statusText,
    error?.error?.message,
    error?.response?.statusText
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()

  return { status, message }
}

function isTemporaryGeminiError(error) {
  const { status, message } = getErrorDetails(error)

  return (
    [429, 500, 502, 503, 504].includes(status) ||
    message.includes('unavailable') ||
    message.includes('high demand') ||
    message.includes('overloaded') ||
    message.includes('resource_exhausted') ||
    message.includes('rate limit') ||
    message.includes('too many requests') ||
    message.includes('temporarily')
  )
}

function getFriendlyGeminiError(error) {
  const { status, message } = getErrorDetails(error)

  if (status === 429 || message.includes('resource_exhausted') || message.includes('rate limit')) {
    return new Error('Gemini is receiving too many requests right now. Please wait a little and try again.')
  }

  if ([500, 502, 503, 504].includes(status) || isTemporaryGeminiError(error)) {
    return new Error('Gemini is temporarily unavailable due to high demand. Please try again in a few minutes.')
  }

  return error
}

function cleanDiagram(raw) {
  if (!raw || typeof raw !== 'object') {
    throw new Error('The AI response was not a valid diagram.')
  }

  const inputNodes = Array.isArray(raw.nodes) ? raw.nodes.slice(0, 60) : []
  const ids = new Set()
  const idMap = new Map()

  const safeNodes = inputNodes.map((node, index) => {
    const rawId = String(node.id || `step-${index + 1}`)
    let id = rawId
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '-')
      .slice(0, 60)

    if (!id) id = `step-${index + 1}`
    const originalId = id
    let suffix = 2
    while (ids.has(id)) {
      id = `${originalId}-${suffix}`
      suffix += 1
    }
    ids.add(id)

    if (!idMap.has(rawId)) idMap.set(rawId, id)

    const kind = allowedKinds.has(node.kind) ? node.kind : 'process'
    const x = Number(node.position?.x)
    const y = Number(node.position?.y)

    return {
      id,
      type: kind === 'start' ? 'input' : kind === 'end' ? 'output' : 'default',
      position: {
        x: Number.isFinite(x) ? Math.max(0, Math.min(x, 5000)) : 240,
        y: Number.isFinite(y) ? Math.max(0, Math.min(y, 10000)) : index * 110
      },
      data: {
        label: String(node.label || `Step ${index + 1}`).slice(0, 120),
        kind
      }
    }
  })

  const safeEdges = (Array.isArray(raw.edges) ? raw.edges : [])
    .slice(0, 100)
    .map((edge, index) => {
      const source = idMap.get(String(edge.source)) || String(edge.source)
      const target = idMap.get(String(edge.target)) || String(edge.target)

      if (!ids.has(source) || !ids.has(target)) return null

      return {
        id: String(edge.id || `edge-${index + 1}`).slice(0, 80),
        source,
        target,
        ...(edge.label ? { label: String(edge.label).slice(0, 40) } : {}),
        ...(edge.animated ? { animated: true } : {})
      }
    })
    .filter(Boolean)

  if (!safeNodes.length) {
    throw new Error('The generated diagram did not contain any steps. Try a clearer input.')
  }

  return {
    title: String(raw.title || 'Generated flowchart').slice(0, 140),
    nodes: safeNodes,
    edges: safeEdges
  }
}

function buildInstructions(sourceType, language) {
  if (sourceType !== 'code') {
    return `Convert the process description into a clear flowchart.
Identify the start, end, actions, inputs/outputs, decisions and alternate paths.
Use decision nodes for conditions and label outgoing branches Yes/No or with the relevant condition.
Represent repeated actions as a loop with a return connector where appropriate.
Do not invent business steps that are not implied by the description.`
  }

  return `You are converting source code into a control-flow flowchart.
The declared source language is ${language || 'unspecified'}.

Analyze the supplied source code and represent its actual control flow:
- Create a Start node and an End node.
- Represent meaningful statements or grouped sequential statements as Process nodes.
- Represent if/else, switch/case and other branching conditions as Decision nodes.
- Label each outgoing decision edge with the actual branch condition (for example, "true", "false", "case 1", "default").
- Represent loops (for, while, do-while, foreach) with a Decision node and a backward edge for repetition; include an exit edge.
- Represent input and output operations as Input nodes when useful.
- Represent function calls as concise Process nodes. If a function's body is included and materially affects the flow, include its important logic without duplicating every trivial statement.
- Preserve the order of execution, return paths, early exits, and exception paths when they are present.
- Do not execute the code, guess runtime values, or invent missing logic.
- Ignore comments and formatting unless they explain a meaningful step.
- For syntax that is incomplete, state the uncertainty in a concise process label rather than inventing behavior.
- Keep the diagram readable, vertically arranged, with branches separated horizontally. Use concise labels.`
}

async function requestGeminiWithRetry(ai, contents) {
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      return await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents,
        config: {
          responseMimeType: 'application/json',
          temperature: 0.1
        }
      })
    } catch (error) {
      const shouldRetry = isTemporaryGeminiError(error)
      const retriesRemain = attempt < MAX_RETRIES

      if (!shouldRetry || !retriesRemain) {
        if (shouldRetry) {
          throw getFriendlyGeminiError(error)
        }
        throw error
      }

      const delay = INITIAL_RETRY_DELAY_MS * (2 ** attempt)
      console.warn(
        `Gemini temporarily unavailable. Retrying in ${delay / 1000}s (attempt ${attempt + 1} of ${MAX_RETRIES}).`
      )
      await wait(delay)
    }
  }

  throw new Error('Gemini is temporarily unavailable. Please try again in a few minutes.')
}

async function generateDiagram(prompt, sourceType = 'text', language = '') {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('Diagram generation is not configured yet. Add GEMINI_API_KEY to the backend environment.')
  }

  if (!['text', 'code'].includes(sourceType)) {
    throw new Error('Unsupported generation type.')
  }

  const { GoogleGenAI } = await import('@google/genai')
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
  const instructions = buildInstructions(sourceType, language)

  const contents = [{
    role: 'user',
    parts: [{
      text: `${instructions}

Return only valid JSON matching this exact structure:
{
  "title": "Short diagram title",
  "nodes": [
    {
      "id": "unique-id",
      "kind": "start|end|process|decision|input",
      "label": "Concise step label",
      "position": { "x": 240, "y": 0 }
    }
  ],
  "edges": [
    {
      "id": "edge-1",
      "source": "existing-node-id",
      "target": "existing-node-id",
      "label": "Branch label when useful"
    }
  ]
}

Requirements:
- Use unique node IDs containing only letters, numbers, hyphens or underscores.
- Every edge source and target must match an existing node ID.
- Include a connected Start-to-End flow wherever the input supports it.
- Keep node labels under 120 characters.
- Use positions that form a readable top-to-bottom layout. Put alternate branches in different x positions.
- Return JSON only, without Markdown fences or commentary.

INPUT:
${prompt}`
    }]
  }]

  const response = await requestGeminiWithRetry(ai, contents)

  let parsed
  try {
    parsed = JSON.parse(response.text)
  } catch {
    throw new Error('The diagram could not be structured. Try simplifying the code or describing the process more clearly.')
  }

  return cleanDiagram(parsed)
}

module.exports = generateDiagram
