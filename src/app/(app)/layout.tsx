import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createSubject, signOut } from './actions'

export const dynamic = 'force-dynamic'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const [{ data: subjects }, { data: pages }] = await Promise.all([
    supabase.from('subjects').select('id,name').order('created_at'),
    supabase.from('pages').select('id,title,subject_id').order('position').order('created_at'),
  ])
  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-64 shrink-0 flex-col gap-5 border-r border-line p-4 md:flex">
        <Link href="/today" className="flex items-center gap-2 text-xl font-extrabold">
          <img src="/luce-logo.png" alt="" className="h-9 w-9 rounded-full object-cover" /> Luce
        </Link>
        <Link href="/today" className="rounded-lg bg-leafsoft px-3 py-2 text-sm font-bold">Aujourd’hui</Link>
        <Link href="/reviser" className="px-3 text-sm font-bold">Réviser</Link>
        <nav aria-label="Matières" className="flex flex-1 flex-col gap-3 overflow-y-auto">
          {(subjects ?? []).map((s) => (
            <div key={s.id}>
              <Link href={`/s/${s.id}`} className="block py-1 font-extrabold">{s.name}</Link>
              {(pages ?? []).filter((p) => p.subject_id === s.id).map((p) => (
                <Link key={p.id} href={`/p/${p.id}`} className="block truncate py-1 pl-3 text-sm text-muted hover:text-ink">{p.title}</Link>
              ))}
            </div>
          ))}
        </nav>
        <form action={createSubject} className="flex gap-2">
          <label htmlFor="new-subject" className="sr-only">Nouvelle matière</label>
          <input id="new-subject" name="name" placeholder="Nouvelle matière" required maxLength={120} className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-line bg-white px-3 text-sm" />
          <button className="min-h-[44px] rounded-xl bg-leaf px-3 font-extrabold text-white" aria-label="Ajouter la matière">+</button>
        </form>
        <Link href="/subjects" className="text-sm text-muted underline">Mon niveau</Link>
        <form action={signOut}><button className="text-sm text-muted underline">Me déconnecter</button></form>
      </aside>
      <main className="min-w-0 flex-1 px-5 pb-24 pt-8 md:px-12 md:pb-8">{children}</main>
      <nav aria-label="Navigation" className="fixed inset-x-0 bottom-0 flex justify-around border-t border-line bg-white py-3 text-sm font-bold md:hidden">
        <Link href="/today">Aujourd’hui</Link>
        <Link href="/reviser">Réviser</Link>
        <Link href="/subjects">Matières</Link>
      </nav>
    </div>
  )
}
