export default function handler(_req, res) {
  res.setHeader('Cache-Control', 'no-store')
  return res.json({ enabled: Boolean(process.env.GEMINI_API_KEY) })
}
