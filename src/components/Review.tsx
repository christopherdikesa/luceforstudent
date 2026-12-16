'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'

type Card = { id: string; question: string; summary: string; box: number }
const DAYS = [1, 1, 3, 7, 14, 30]

export default function Review({ cards }: { cards: Card[] }) {
  const [queue, setQueue] = useState(cards)
  const [shown, setShown] = useState(false)
  const [msg, setMsg] = useState('')
  const card = queue[0]

  const answer = async (ok: boolean) => {
    const box = ok ? Math.min(card.box + 1, 5) : 0
    const due = new Date(Date.now() + DAYS[box] * 86400000).toISOString().slice(0, 10)
    const { data } = await createClient().from('cards').update({ box, due }).eq('id', card.id).select('id')
    if (!data?.length) return setMsg('Pas de connexion : réponse non enregistrée. Réessaie.')
    setMsg(''); setShown(false)
    // Une carte ratée revient à la fin de la séance.
    setQueue(ok ? queue.slice(1) : [...queue.slice(1), { ...card, box }])
  }

  if (!card) return <p className="mx-auto max-w-xl text-xl font-extrabold">{cards.length ? 'Bravo, c’est fini pour aujourd’hui !' : 'Aucune carte à réviser. Souligne un passage de ton cours et crée une carte.'}</p>
  const btn = 'min-h-[52px] flex-1 rounded-xl font-extrabold'
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4">
      <p className="text-sm text-muted">{queue.length} carte(s) restante(s)</p>
      <div className="rounded-2xl border border-line bg-white p-5">
        <p className="text-xl font-extrabold">{card.question}</p>
        {shown && <p className="mt-4 whitespace-pre-wrap">{card.summary}</p>}
      </div>
      {shown ? (
        <div className="flex gap-3">
          <button onClick={() => answer(false)} className={`${btn} border border-line bg-white`}>Raté</button>
          <button onClick={() => answer(true)} className={`${btn} bg-leaf text-white`}>Je savais</button>
        </div>
      ) : <button onClick={() => setShown(true)} className={`${btn} bg-leaf text-white`}>Voir la réponse</button>}
      <p role="status" className="text-sm text-red-800">{msg}</p>
    </div>
  )
}
