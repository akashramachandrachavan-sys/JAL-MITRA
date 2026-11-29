// Secrets are deliberately NOT in wrangler.jsonc, so `wrangler types` only knows about them
// when a local .dev.vars exists. Declaring them here keeps type-checking identical on every machine.
// (Bindings and vars come from the generated worker-configuration.d.ts.)
interface Env {
  SUPABASE_URL: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  SUPABASE_ANON_KEY: string;
  SESSION_SECRET: string;
  PHONE_PEPPER: string;
}
