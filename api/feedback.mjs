// Only allow predefined answers. Never log request bodies, headers or user text.
let minute, count = 0
export default function feedback(req,res) {
  res.setHeader('Cache-Control','no-store')
  if (req.method !== 'POST') return res.status(405).end()
  if (!req.headers.host || req.headers.origin !== 'https://' + req.headers.host ||
      req.headers['content-type'] !== 'application/json') return res.status(403).end()
  const body = req.body
  if (!body || Object.keys(body).sort().join() !== 'area,rating,reason' ||
      !['overview','invoices','pricing','suppliers','assistant','general','coffee'].includes(body.area) ||
      !['yes','partly','no'].includes(body.rating) ||
      !['navigation','clarity','input','bug','missing','none'].includes(body.reason))
    return res.status(400).end()
  const now = Math.floor(Date.now()/60000)
  if (now !== minute) { minute = now; count = 0 }
  if (++count > 60) return res.status(429).end()
  console.info('app-feedback', {area:body.area,rating:body.rating,reason:body.reason})
  return res.status(204).end()
}
