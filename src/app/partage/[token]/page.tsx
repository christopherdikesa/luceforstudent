import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export default async function Partage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const db = await createClient()
  const { data: deck } = await db.rpc('shared_deck', { p_token: token })
  if (!deck) notFound()
  const { data: { user } } = await db.auth.getUser()

  async function add() {
    'use server'
    const { data } = await (await createClient()).rpc('import_deck', { p_token: token })
    if (data) redirect(`/s/${data}`)
  }

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-3 px-5 py-8">
      <h1 className="text-3xl font-extrabold">{deck.name}</h1>
      {user ? (
        <form action={add}><button className="min-h-[52px] w-full rounded-xl bg-leaf font-extrabold text-white">Ajouter à mes cartes</button></form>
      ) : (
        <Link href="/login" className="rounded-xl bg-leaf py-3 text-center font-extrabold text-white">Créer un compte, puis rouvrir ce lien</Link>
      )}
      {deck.cards.map((c: { question: string; summary: string }, i: number) => (
        <details key={i} className="rounded-2xl border border-line bg-white p-4">
          <summary className="font-bold">{c.question}</summary>
          <p className="mt-2 whitespace-pre-wrap">{c.summary}</p>
        </details>
      ))}
    </main>
  )
}
