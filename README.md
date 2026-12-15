# Margin Rescue V3 review

This branch runs the review website and its optional AI guide as a single Cloudflare Worker. No Nebius keys are used. Do not change the production domain.

## Independent preview

Connect the v3-cloud-review branch in Cloudflare Workers Builds. Use the repository root, build command npm run build and deploy command npx wrangler deploy. Alternatively, with Node 22 and an authenticated Wrangler environment run npm test and npm run deploy. Use a free account and verify current Workers AI quotas before enabling. No keys go into the repository. Workers AI uses the AI binding and CHAT_LIMIT limits each network address to six requests per minute per location. Cloudflare service limits apply. Optional VISITS analytics counts page loads only when bound. No invoice content is included. The Pages middleware is for the earlier static fallback only.

## Review

Open the workers.dev address in a signed-out browser. Check /api/ready for enabled true. In the floating chat, enable Cloudflare AI, ask where to check margins and follow up with “What next?”. Verify the Cloudflare label and time, open the suggested tool and try the sample. Turn off AI and test again. Ask for a shift summary. This always runs locally. Never enter business secrets in chat. Turning on AI sends the last four eligible questions since opt-in and the current page name to Cloudflare. No invoice or shift fields are attached. Chat is displayed as plain text. The assistant cannot change records. AI answers can be wrong.

Business Tools opens the shift overview, invoice results, pricing calculator and supplier comparison. Sales imports require product recipes and explicit unit prices. Confirm every batch before applying. Start empty before importing real data. Shift data is held in the current tab. Save a backup before closing. Photo scans support single English pack lines. CSV files are processed on device. The app has no live POS connection.

## Checks

Run npm test at the root and bash verify.sh in src. Gateway tests use simulated model responses. Browser checks require the deployed binding for live AI. The optional static build from bash build.sh has no cloud model.
