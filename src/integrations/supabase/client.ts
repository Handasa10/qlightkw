import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';

// The backend is chosen at build time (VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY build args in
// Dokploy); without them the site keeps using the hosted Supabase project.
export const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || "https://yubebbfsmlopmnluajgf.supabase.co").replace(/\/+$/, "");
// Public storage path for files in a bucket, e.g. publicStorageUrl("product-images")
export const publicStorageUrl = (bucket: string) => `${SUPABASE_URL}/storage/v1/object/public/${bucket}`;
const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl1YmViYmZzbWxvcG1ubHVhamdmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk2MjQxNDUsImV4cCI6MjA4NTIwMDE0NX0.625SioK5zQ0n5LtS7JCWarCaUdOw8-VltlHQRhZfs1o";

// Import the supabase client like this:
// import { supabase } from "@/integrations/supabase/client";

export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    storage: localStorage,
    persistSession: true,
    autoRefreshToken: true,
  }
});
// Edge functions report failures as JSON ({ error: "..." }) with a non-2xx status, but
// supabase-js only surfaces "Edge Function returned a non-2xx status code". Read the body so
// every caller (and every toast) shows the real reason.
const invokeFunction = supabase.functions.invoke.bind(supabase.functions);
supabase.functions.invoke = (async (...args: Parameters<typeof invokeFunction>) => {
  const result = await invokeFunction(...args);
  const context = (result.error as { context?: Response } | null)?.context;
  if (result.error && context && typeof context.json === 'function') {
    try {
      const body = await context.clone().json();
      if (body?.error) result.error.message = String(body.error);
    } catch {
      // Body wasn't JSON; keep the generic message
    }
  }
  return result;
}) as typeof supabase.functions.invoke;
