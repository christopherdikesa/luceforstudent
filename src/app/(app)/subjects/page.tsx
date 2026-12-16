import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { createSubject, setLevel, signOut } from '../actions'

export const dynamic = 'force-dynamic'

export default async function Subjects() {
  const db = await createClient()
  const [{ data: subjects }, { data: profile }] = await Promise.all([
    db.from('subjects').select('id,name').order('created_at'),
    db.from('profiles').select('level').maybeSingle(),
  ])
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4">
      <h1 className="text-3xl font-extrabold">Mes matières</h1>
      {(subjects ?? []).length === 0 && <p className="text-muted">Crée ta première matière pour commencer à écrire tes cours.</p>}
      <ul className="flex flex-col gap-2">
        {(subjects ?? []).map((s) => (
          <li key={s.id}><Link href={`/s/${s.id}`} className="block rounded-2xl border border-line bg-white p-4 font-extrabold">{s.name}</Link></li>
        ))}
      </ul>
      <form action={createSubject} className="flex gap-2">
        <label htmlFor="name" className="sr-only">Nom de la matière</label>
        <input id="name" name="name" required maxLength={120} placeholder="Biologie" className="min-h-[44px] flex-1 rounded-xl border border-line px-3" />
        <button className="min-h-[44px] rounded-xl bg-leaf px-4 font-extrabold text-white">Créer</button>
      </form>
      <form action={setLevel} className="flex flex-wrap items-center gap-2 text-sm">
        <label htmlFor="level" className="font-bold">Je suis</label>
        <select key={profile?.level} id="level" name="level" defaultValue={profile?.level ?? 'etudiant'} className="min-h-[44px] rounded-xl border border-line bg-white px-3">
          <option value="eleve">élève (collège, lycée)</option>
          <option value="etudiant">étudiant</option>
        </select>
        <button className="min-h-[44px] font-bold underline">Enregistrer</button>
      </form>
      <form action={signOut}><button className="text-sm text-muted underline">Me déconnecter</button></form>
    </div>
  )
}
