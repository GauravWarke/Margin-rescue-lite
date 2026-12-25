// Fail closed. Production requires an explicit release flag and a separate live configuration.
export function commercial(env=process.env){
 return env.VERCEL_ENV==='production'&&env.MR_COMMERCIAL==='enabled'&&
   /^https:\/\/[a-z0-9.-]+$/i.test(env.APP_ORIGIN||'')&&
   /^sk_live_.+/.test(env.STRIPE_SECRET_KEY||'')&&/^price_.+/.test(env.STRIPE_PRICE_ID||'')&&
   /^whsec_.+/.test(env.STRIPE_WEBHOOK_SECRET||'')&&
   !!(env.SUPABASE_URL&&env.SUPABASE_SERVICE_ROLE_KEY&&env.SUPABASE_ANON_KEY)
}
