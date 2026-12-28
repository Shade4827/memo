export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  TEAM_DOMAIN?: string;
  POLICY_AUD?: string;
  ALLOWED_EMAIL?: string;
  ACCESS_BYPASS?: string;
}
