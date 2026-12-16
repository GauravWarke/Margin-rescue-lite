import worker from '../rescue.mjs'

let count = 0
let minute = 0
// Per warm instance only. Forget all counters each minute.
const clients = new Map()
function allowRequest(client) {
  const current = Math.floor(Date.now() / 60000)
  if (current !== minute) { minute = current; count = 0; clients.clear() }
  if (count >= 15) return { success: false }
  if (client) {
    const used = clients.get(client) || 0
    if (used >= 6) return { success: false }
    clients.set(client, used + 1)
  }
  count++
  return { success: true }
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
  const model = process.env.GEMINI_MODEL || 'gemini-flash-lite-latest'
  let providerFailure;
  const response = await worker.fetch(request, {
    CHAT_LIMIT: { limit: () => allowRequest(req.headers["x-vercel-forwarded-for"]) },
    AI: key && { async run(_model, { messages }) {
      const result = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: messages[0].content }] },
          contents: [{ parts: [{ text: messages[1].content }] }],
          generationConfig: { maxOutputTokens: 700, temperature: 0.3 }
        }),
        signal: AbortSignal.timeout(28000)
      }).catch(error => {
        providerFailure = error.name === 'TimeoutError' ? 'provider_timeout' : 'provider_connection';
        throw error;
      })
      if (!result.ok) {
        providerFailure = result.status === 429 ? 'provider_quota' : [400,401,403].includes(result.status) ? 'provider_configuration' : result.status === 404 ? 'model_unavailable' : 'provider_unavailable'
        throw new Error('Gemini unavailable')
      }
      const data = await result.json()
      return { response: data.candidates?.[0]?.content?.parts?.filter(part => !part.thought).map(part => part.text ?? '').join('') }
    } }
  })
  res.setHeader('Cache-Control', 'no-store')
  const data = await response.json()
  if (response.ok) data.model = model
  if (providerFailure) data.reason = providerFailure
  return res.status(response.status).json(data)
}
