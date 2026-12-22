// Release checks run inside Vercel builds too, where real production
// configuration is inherited. Keep provider-disabled fixtures deterministic
// even with a configured site; never weaken the deployed application's guard.
export function offlineFixtureEnv() {
  Object.assign(process.env, {
    APP_RUNTIME:'', VERCEL:'', VERCEL_ENV:'fixture', ADMIN_PASSWORD:'',
    SUPABASE_URL:'', SUPABASE_SECRET_KEY:'', VISITOR_IDENTITY_KEY:'', VISITOR_VERIFIED_EMAIL_ENABLED:'',
    GEMINI_API_KEY:'', GEMINI_API_KEYS:'', GEMINI_DURABLE_LIMITS:'',
    CLOUDFLARE_ACCOUNT_ID:'', CLOUDFLARE_WORKERS_AI_TOKEN:'', CLOUDFLARE_AI_FREE_ONLY:'',
  });
}
export function blockNonlocalFixtureFetch() {
  const nativeFetch=globalThis.fetch;
  globalThis.fetch=(input,opts)=>{
    const target=new URL(input instanceof Request?input.url:String(input));
    if(target.protocol!=='http:'||target.hostname!=='127.0.0.1') {
      throw new Error('External requests forbidden in offline release fixture');
    }
    return nativeFetch(input,opts);
  };
}
