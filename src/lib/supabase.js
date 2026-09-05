/**
 * ARCHITECTURE NOTICE:
 * Direct Supabase connections have been completely removed from the frontend client.
 * All data access is routed strictly through the backend REST API (/api/*) which communicates
 * securely with Supabase using server-side service credentials.
 */
export const isSupabaseConfigured = false;
export const supabase = null;
