import worker from '../rescue.mjs'

let count = 0
let minute = 0
function allowRequest() {
  const current = Math.floor(Date.now() / 60000)
  if (current !== minute) { minute = current; count = 0 }
  return { success: ++count <= 15 }
}

export default async function handler(req, res) {
  const host = req.headers.host
  const origin = 'https://' + host
  const headers = new Headers()
  for (const [name, value] of Object.entries(req.headers)) {
    if (typeof value === 'string') headers.set(name, value)
  }
  const payload = req.method === 'POST' ? JSON.stringify(req.body ?? null) : undefined
  if (payload) headers.set('Content-Length', String(Buffer.byteLength(payload)))
  const request = new Request(origin + '/api/guide', { method: req.method, headers, body: payload })
  const key = process.env.GEMINI_API_KEY
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash'
  const response = await worker.fetch(request, {
    CHAT_LIMIT: { limit: allowRequest },
    AI: key && { async run(_model, { messages }) {
      const result = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: messages[0].content }] },
          contents: [{ parts: [{ text: messages[1].content }] }],
          generationConfig: { maxOutputTokens: 320, thinkingConfig: { thinkingBudget: 0 }, temperature: 0.3 }
        }),
        signal: AbortSignal.timeout(12000)
      })
      if (!result.ok) throw new Error('Gemini unavailable')
      const data = await result.json()
      return { response: data.candidates?.[0]?.content?.parts?.map(part => part.text ?? '').join('') }
    } }
  })
  res.setHeader('Cache-Control', 'no-store')
  const data = await response.json()
  if (response.ok) data.model = model
  return res.status(response.status).json(data)
}
