'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export default function Deck({ subjectId, name, token, cards }: { subjectId: string; name: string; token: string | null; cards: { id: string; question: string }[] }) {
  const router = useRouter()
  const [share, setShare] = useState(token)
  const db = createClient()
  const setToken = async (value: string | null) => {
    const { error } = await db.from('subjects').update({ share_token: value }).eq('id', subjectId)
    if (!error) setShare(value)
  }
  const link = share && typeof window !== 'undefined' ? `${window.location.origin}/partage/${share}` : ''
  return (
    <section className="rounded-2xl border border-line bg-white p-4">
      <h2 className="font-extrabold">{cards.length} carte(s)</h2>
      <ul>
        {cards.map((c) => (
          <li key={c.id} className="flex justify-between gap-2 py-1 text-sm">
            {c.question}
            <button aria-label="Supprimer la carte" onClick={async () => { await db.from('cards').delete().eq('id', c.id); router.refresh() }} className="min-h-[44px] px-2 text-red-800">✕</button>
          </li>
        ))}
      </ul>
      {cards.length > 0 && !share && <button onClick={() => setToken(crypto.randomUUID())} className="min-h-[44px] font-bold underline">Partager à ma promo</button>}
      {share && (
        <div className="flex flex-col gap-2 text-sm">
          <input readOnly value={link} aria-label="Lien de partage" onFocus={(e) => e.target.select()} className="min-h-[44px] rounded-xl border border-line px-3" suppressHydrationWarning />
          <button onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`Cartes de révision « ${name} » : ${link}`)}`)} className="min-h-[44px] rounded-xl bg-leaf font-extrabold text-white">Envoyer sur WhatsApp</button>
          <button onClick={() => setToken(null)} className="text-muted underline">Arrêter le partage</button>
        </div>
      )}
    </section>
  )
}
