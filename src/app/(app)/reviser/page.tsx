import { createClient } from '@/lib/supabase/server'
import Review from '@/components/Review'

export const dynamic = 'force-dynamic'

export default async function Reviser() {
  const db = await createClient()
  const { data } = await db.from('cards').select('id,question,summary,box').lte('due', new Date().toISOString().slice(0, 10)).order('due').limit(20)
  return <Review cards={data ?? []} />
}
