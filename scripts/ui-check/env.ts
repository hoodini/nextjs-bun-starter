/**
 * Environment for the local demo. Every secret the app knows is overridden
 * here: Next never replaces a variable that is already set, so a real
 * .env.local in the folder cannot leak production keys into the demo.
 * The signing secret only ever signs the invented demo user on localhost.
 */
import { DEMO_USER } from './seed';

export const APP_PORT = Number(process.env.UI_PORT ?? 3210);
export const DB_PORT = Number(process.env.MOCK_DB_PORT ?? 54399);
export const BASE = `http://localhost:${APP_PORT}`;
export const DEMO_SECRET = 'local-ui-demo-only-not-a-real-secret';

const db = `http://127.0.0.1:${DB_PORT}`;
export const demoEnv: Record<string, string> = {
  NEXTAUTH_SECRET: DEMO_SECRET, NEXTAUTH_URL: BASE, ALLOWED_EMAILS: DEMO_USER,
  NEXT_PUBLIC_SUPABASE_URL: db, NEXT_PUBLIC_SUPABASE_ANON_KEY: 'demo', SUPABASE_SERVICE_ROLE_KEY: 'demo',
  NEXT_PUBLIC_CALTRACK_SUPABASE_URL: db, CALTRACK_SUPABASE_SERVICE_ROLE_KEY: 'demo',
  GOOGLE_CLIENT_ID: 'demo', GOOGLE_CLIENT_SECRET: 'demo', OPENROUTER_API_KEY: '', OPENAI_API_KEY: '', NANOGPT_API_KEY: '',
  STRAVA_CLIENT_ID: '', STRAVA_CLIENT_SECRET: '', INTERVALS_API_KEY: '', INTERVALS_ATHLETE_ID: '', INTERVALS_TOKEN_KEY: '',
  CRON_SECRET: '', MCP_AUTH_SECRET: '', NEXT_TELEMETRY_DISABLED: '1',
};
