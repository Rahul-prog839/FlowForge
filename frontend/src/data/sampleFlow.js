export const sampleNodes = [
  { id: 'start', type: 'input', position: { x: 260, y: 20 }, data: { label: 'Start process', kind: 'start' } },
  { id: 'request', position: { x: 235, y: 125 }, data: { label: 'Receive request', kind: 'process' } },
  { id: 'check', position: { x: 245, y: 245 }, data: { label: 'Details complete?', kind: 'decision' } },
  { id: 'review', position: { x: 40, y: 385 }, data: { label: 'Ask for missing details', kind: 'process' } },
  { id: 'approve', position: { x: 390, y: 385 }, data: { label: 'Review request', kind: 'process' } },
  { id: 'end', type: 'output', position: { x: 390, y: 510 }, data: { label: 'Finish', kind: 'end' } }
]

export const sampleEdges = [
  { id: 'e1', source: 'start', target: 'request', animated: true },
  { id: 'e2', source: 'request', target: 'check' },
  { id: 'e3', source: 'check', target: 'review', label: 'No' },
  { id: 'e4', source: 'check', target: 'approve', label: 'Yes' },
  { id: 'e5', source: 'approve', target: 'end' }
]
