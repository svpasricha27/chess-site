import { createClient } from '@supabase/supabase-js'

// Public, approximate member count for the homepage ("220+", "230+", ...).
// Uses the service role key server-side because row-level security hides
// members who haven't opted into the directory from anonymous visitors.
// Only the count leaves this function — never any member data.

const APPROVED_STATUSES = ['full', 'trainee']

export function formatMemberCount(n) {
  if (!Number.isFinite(n) || n <= 0) return null
  if (n < 10) return String(n)
  return `${Math.floor(n / 10) * 10}+`
}

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET only' })

  const supabaseUrl = process.env.VITE_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceRoleKey) return res.status(500).json({ error: 'Supabase not configured' })

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  })

  const { count, error } = await supabase
    .from('members')
    .select('id', { count: 'exact', head: true })
    .in('status', APPROVED_STATUSES)

  if (error) return res.status(500).json({ error: 'Could not count members' })

  // Cache at Vercel's edge for an hour; serve the old value while refreshing.
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400')
  return res.status(200).json({ display: formatMemberCount(count) })
}
