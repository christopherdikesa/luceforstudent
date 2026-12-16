import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import Deck from '@/components/Deck'
import Manage from '@/components/Manage'
import ImportPdf from '@/components/ImportPdf'
import { createPage } from '../../actions'

export const dynamic = 'force-dynamic'

export default async function Subject({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: subject } = await supabase.from('subjects').select('id,name,share_token').eq('id', id).maybeSingle()
  if (!subject) notFound()
  const { data: pages } = await supabase.from('pages').select('id,title,updated_at').eq('subject_id', id).order('position').order('created_at')
  const { data: cards } = await supabase.from('cards').select('id,question').eq('subject_id', id).order('created_at')
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4">
      <h1 className="text-3xl font-extrabold">{subject.name}</h1>
      {(pages ?? []).length === 0 && <p className="text-muted">Aucune page pour l’instant. Crée la première pour écrire ton cours.</p>}
      <ul className="flex flex-col gap-2">
        {(pages ?? []).map((p) => (
          <li key={p.id}><Link href={`/p/${p.id}`} className="block rounded-2xl border border-line bg-white p-4 font-bold">{p.title}</Link></li>
        ))}
      </ul>
      <Deck subjectId={subject.id} name={subject.name} token={subject.share_token} cards={cards ?? []} />
      <ImportPdf subjectId={subject.id} />
      <Manage table="subjects" id={subject.id} name={subject.name} />
      <form action={createPage.bind(null, subject.id)}>
        <button className="min-h-[44px] rounded-xl bg-leaf px-5 font-extrabold text-white">Nouvelle page</button>
      </form>
    </div>
  )
}
