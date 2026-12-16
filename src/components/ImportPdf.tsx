'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

// Le texte est extrait dans le navigateur : le fichier n'est pas envoyé au serveur.
export default function ImportPdf({ subjectId }: { subjectId: string }) {
  const router = useRouter()
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  const load = async (file: File) => {
    if (file.size > 20_000_000) return setMsg('Fichier trop lourd (20 Mo maximum).')
    setBusy(true); setMsg('Lecture du PDF…')
    try {
      const pdfjs = await import('pdfjs-dist')
      pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()
      const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise
      const content: object[] = []
      let chars = 0
      for (let n = 1; n <= Math.min(pdf.numPages, 100); n++) {
        const { items } = await (await pdf.getPage(n)).getTextContent()
        const text = items.map((i) => ('str' in i ? i.str + (i.hasEOL ? '\n' : '') : '')).join('')
        chars += text.trim().length
        content.push({ type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: `Page ${n}` }] })
        for (const line of text.split('\n')) if (line.trim()) content.push({ type: 'paragraph', content: [{ type: 'text', text: line }] })
      }
      if (!chars) return setMsg('Aucun texte trouvé : ce PDF est sans doute un scan.')
      const { data, error } = await createClient().from('pages').insert({ subject_id: subjectId, title: file.name.replace(/\.pdf$/i, '').slice(0, 200), content: { type: 'doc', content } }).select('id').single()
      if (error) return setMsg('Enregistrement impossible. Réessaie.')
      router.push(`/p/${data.id}`); router.refresh()
    } catch { setMsg('PDF illisible ou protégé.') } finally { setBusy(false) }
  }

  return (
    <label className="rounded-2xl border border-dashed border-line bg-white p-4 text-sm font-bold">
      Importer un cours en PDF (100 premières pages)
      <input type="file" accept="application/pdf" disabled={busy} onChange={(e) => e.target.files?.[0] && load(e.target.files[0])} className="mt-2 block w-full" />
      <span role="status" className="text-muted">{msg}</span>
    </label>
  )
}
