import { createClient } from '@supabase/supabase-js'
// Serveur uniquement : cette clé contourne la RLS.
export const createAdmin = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
