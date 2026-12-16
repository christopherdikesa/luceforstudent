'use client'
import { remove, rename } from '@/app/(app)/actions'

export default function Manage({ table, id, name }: { table: 'subjects' | 'pages'; id: string; name: string }) {
  const what = table === 'subjects' ? 'cette matière et toutes ses pages' : 'cette page'
  return (
    <details className="text-sm text-muted">
      <summary className="cursor-pointer py-2">{table === 'subjects' ? 'Gérer la matière' : 'Supprimer la page'}</summary>
      {table === 'subjects' && (
        <form action={rename.bind(null, table, id)} className="mb-2 flex gap-2">
          <input name="name" defaultValue={name} required maxLength={120} aria-label="Nouveau nom" className="min-h-[44px] flex-1 rounded-xl border border-line px-3" />
          <button className="rounded-xl border border-line bg-white px-3 font-bold">Renommer</button>
        </form>
      )}
      <form action={remove.bind(null, table, id)} onSubmit={(e) => { if (!window.confirm(`Supprimer définitivement ${what} ?`)) e.preventDefault() }}>
        <button className="min-h-[44px] font-bold text-red-800">Supprimer</button>
      </form>
    </details>
  )
}
