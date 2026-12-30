// Kobler til Supabase hvis adresse og publishable-nøkkel er satt i .env.local (lokalt) eller hos Netlify.
import { createClient } from '@supabase/supabase-js';
import { lagSky } from './sky.js';

export const sky = lagSky({
  url: import.meta.env.VITE_SUPABASE_URL,
  nøkkel: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  lagKlient: createClient,
});
