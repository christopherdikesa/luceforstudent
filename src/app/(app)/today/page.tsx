import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { addTask, toggleTask } from '../actions'

export const dynamic = 'force-dynamic'

export default async function Today() {
  const supabase = await createClient()
  const [{ data: tasks }, { data: last }] = await Promise.all([
    supabase.from('tasks').select('id,title,due_date,done').order('done').order('due_date', { ascending: true, nullsFirst: false }).limit(30),
    supabase.from('pages').select('id,title').order('updated_at', { ascending: false }).limit(1),
  ])
  const today = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
  const resume = last?.[0]
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4">
      <header>
        <h1 className="text-3xl font-extrabold">Bonjour !</h1>
        <p className="text-muted first-letter:uppercase">{today}</p>
      </header>
      {resume && (
        <Link href={`/p/${resume.id}`} className="rounded-2xl border border-line bg-white p-4">
          <h2 className="text-sm font-bold text-muted">Reprendre</h2>
          <p className="font-extrabold">{resume.title}</p>
        </Link>
      )}
      <section className="rounded-2xl border border-line bg-white p-4">
        <h2 className="text-sm font-bold text-muted">À réviser</h2>
        <Link href="/reviser" className="font-extrabold underline">Lancer la révision du jour</Link>
      </section>
      <section className="rounded-2xl border border-line bg-white p-4">
        <h2 className="mb-2 text-sm font-bold text-muted">À faire</h2>
        <ul className="flex flex-col gap-1">
          {(tasks ?? []).map((t) => (
            <li key={t.id} className="flex items-center justify-between gap-3">
              <form action={toggleTask.bind(null, t.id, !t.done)}>
                <button className={`min-h-[44px] text-left ${t.done ? 'text-muted line-through' : 'font-bold'}`} aria-label={t.done ? 'Marquer comme à faire' : 'Marquer comme fait'}>
                  {t.done ? '☑' : '☐'} {t.title}
                </button>
              </form>
              {t.due_date && <span className="rounded-full bg-sky px-2 py-1 text-xs font-bold">{new Date(t.due_date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</span>}
            </li>
          ))}
        </ul>
        <form action={addTask} className="mt-3 flex flex-wrap gap-2">
          <label htmlFor="task" className="sr-only">Nouvelle tâche</label>
          <input id="task" name="title" required maxLength={200} placeholder="Exposé d’histoire…" className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-line px-3" />
          <label htmlFor="due" className="sr-only">Échéance</label>
          <input id="due" name="due" type="date" className="min-h-[44px] rounded-xl border border-line px-2" />
          <button className="min-h-[44px] rounded-xl bg-leaf px-4 font-extrabold text-white">Ajouter</button>
        </form>
      </section>
    </div>
  )
}
