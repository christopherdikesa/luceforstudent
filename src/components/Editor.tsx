'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import { createClient } from '@/lib/supabase/client'

type Status = 'saved' | 'saving' | 'offline'
type Mode = 'explain' | 'simplify' | 'summarize' | 'correct' | 'card'
type Ai = { state: 'idle' | 'loading' | 'streaming' | 'done' | 'error'; text: string; remaining?: string | null }
const ACTIONS: [Mode, string][] = [['explain', 'Expliquer'], ['simplify', 'Simplifier'], ['summarize', 'Résumer'], ['correct', 'Corriger'], ['card', 'Créer une carte']]
type Doc = { title: string; content: unknown }
type Props = { subjectId: string; id: string; initialTitle: string; initialContent: unknown; updatedAt: string }

const draftKey = (id: string) => `luce:draft:${id}`
const LABEL: Record<Status, string> = { saved: 'Enregistré', saving: 'Enregistrement…', offline: 'Hors connexion : enregistré sur cet appareil' }

// Sauvegarde locale immédiate (marche hors ligne), puis synchronisation Supabase après 800 ms d'inactivité.
export default function Editor({ subjectId, id, initialTitle, initialContent, updatedAt }: Props) {
  const supabase = useMemo(() => createClient(), [])
  const [title, setTitle] = useState(initialTitle)
  const [status, setStatus] = useState<Status>('saved')
  const [ai, setAi] = useState<Ai>({ state: 'idle', text: '' })
  const [card, setCard] = useState<{ question: string; summary: string } | null>(null)
  const [note, setNote] = useState('')
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const version = useRef(0)
  const saved = useRef(0)
  const queue = useRef(Promise.resolve())
  const latest = useRef<Doc>({ title: initialTitle, content: initialContent })

  // Une sauvegarde à la fois ; le brouillon n'est effacé que si rien n'a changé entre-temps.
  const save = async () => {
    const v = version.current
    if (v === saved.current) return
    setStatus('saving')
    const { data, error } = await supabase.from('pages').update({ title: latest.current.title.trim() || 'Sans titre', content: latest.current.content }).eq('id', id).select('id')
    if (error || !data?.length) return setStatus('offline')
    saved.current = v
    if (v !== version.current) return
    try { localStorage.removeItem(draftKey(id)) } catch { /* stockage indisponible */ }
    setStatus('saved')
  }
  const flush = () => { queue.current = queue.current.then(save).catch(() => setStatus('offline')) }
  const schedule = () => {
    version.current++
    try { localStorage.setItem(draftKey(id), JSON.stringify({ ...latest.current, at: Date.now() })) } catch { /* stockage indisponible */ }
    setStatus('saving')
    clearTimeout(timer.current)
    timer.current = setTimeout(flush, 800)
  }

  const editor = useEditor({
    extensions: [StarterKit, Placeholder.configure({ placeholder: 'Écris ton cours ici…' })],
    content: initialContent as object,
    immediatelyRender: false,
    editorProps: { attributes: { class: 'tiptap' } },
    onUpdate: ({ editor }) => { latest.current.content = editor.getJSON(); schedule() },
  })

  useEffect(() => {
    if (!editor) return
    try {
      const raw = localStorage.getItem(draftKey(id))
      if (!raw) return
      const draft = JSON.parse(raw) as Doc & { at: number }
      if (draft.at > Date.parse(updatedAt)) {
        latest.current = { title: draft.title, content: draft.content }
        setTitle(draft.title)
        editor.commands.setContent(draft.content as object)
        version.current++
        flush()
      }
    } catch { /* brouillon illisible : ignoré */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor])

  useEffect(() => {
    const retry = () => flush()
    window.addEventListener('online', retry)
    return () => window.removeEventListener('online', retry)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Le tuteur travaille sur le passage sélectionné ; la clé du fournisseur reste côté serveur (/api/ai).
  const ask = async (mode: Mode) => {
    if (!editor) return
    const { from, to } = editor.state.selection
    const text = editor.state.doc.textBetween(from, to, '\n').trim()
    if (!text) return setAi({ state: 'error', text: 'Sélectionne d’abord un passage de ton cours.' })
    setAi({ state: 'loading', text: '' }); setCard(null); setNote('')
    try {
      const res = await fetch('/api/ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode, text }) })
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => null)
        return setAi({ state: 'error', text: j?.error ?? 'Le tuteur ne répond pas. Réessaie dans un instant.' })
      }
      const remaining = res.headers.get('x-ai-remaining')
      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let acc = ''
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        acc += decoder.decode(value, { stream: true })
        setAi({ state: 'streaming', text: acc, remaining })
      }
      setAi({ state: 'done', text: acc, remaining })
      if (mode === 'card') {
        const m = acc.match(/QUESTION\W*([\s\S]*?)\n\W*R[ÉE]SUM[ÉE]\W*([\s\S]*)/i)
        setCard({ question: m?.[1].trim() ?? '', summary: (m?.[2] ?? acc).trim() })
      }
    } catch {
      setAi({ state: 'error', text: 'Connexion perdue. Réessaie quand tu es de nouveau en ligne.' })
    }
  }

  const saveCard = async () => {
    if (!card?.question.trim() || !card.summary.trim()) return setNote('Remplis la question et la réponse.')
    const { error } = await supabase.from('cards').insert({ subject_id: subjectId, question: card.question.trim().slice(0, 500), summary: card.summary.trim().slice(0, 3000) })
    if (error) return setNote('Enregistrement impossible. Réessaie.')
    setCard(null); setNote('Carte enregistrée. Elle est dans « Réviser ».')
  }

  const btn = (label: string, active: boolean, run: () => void) => (
    <button type="button" aria-pressed={active} onClick={run} className={`min-h-[44px] rounded-lg px-3 text-sm font-bold ${active ? 'bg-leaf text-white' : 'bg-white border border-line'}`}>{label}</button>
  )

  return (
    <div className="mx-auto max-w-2xl">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor="page-title" className="sr-only">Titre de la page</label>
        <input
          id="page-title" value={title} maxLength={200} placeholder="Sans titre"
          onChange={(e) => { setTitle(e.target.value); latest.current.title = e.target.value; schedule() }}
          className="w-full bg-transparent text-3xl font-extrabold outline-none"
        />
        <span role="status" className="shrink-0 text-xs text-muted">{LABEL[status]}</span>
      </div>
      {editor && (
        <div className="sticky top-0 z-10 my-3 flex flex-wrap gap-2 bg-white py-2" role="toolbar" aria-label="Mise en forme">
          {btn('Gras', editor.isActive('bold'), () => editor.chain().focus().toggleBold().run())}
          {btn('Italique', editor.isActive('italic'), () => editor.chain().focus().toggleItalic().run())}
          {btn('Titre', editor.isActive('heading', { level: 2 }), () => editor.chain().focus().toggleHeading({ level: 2 }).run())}
          {btn('Liste', editor.isActive('bulletList'), () => editor.chain().focus().toggleBulletList().run())}
          <span className="mx-1 w-px bg-line" aria-hidden="true" />
          {ACTIONS.map(([mode, label]) => (
            <button key={mode} type="button" onClick={() => ask(mode)} disabled={ai.state === 'loading' || ai.state === 'streaming'} className="min-h-[44px] rounded-lg bg-leafsoft px-3 text-sm font-bold text-ink disabled:opacity-50">{label}</button>
          ))}
        </div>
      )}
      {ai.state !== 'idle' && (
        <div role="status" aria-busy={ai.state === 'loading' || ai.state === 'streaming'} className="mb-4 rounded-2xl border border-line bg-white p-4">
          <div className="flex items-center gap-2 text-sm font-bold"><img src="/luce-logo.png" alt="" className="h-7 w-7 rounded-full object-cover" /> Tuteur Luce</div>
          <p className={`mt-2 whitespace-pre-wrap text-[15px] leading-relaxed ${ai.state === 'error' ? 'text-red-800' : ''}`}>{ai.state === 'loading' ? 'Luce réfléchit…' : ai.text}</p>
          {ai.state === 'done' && <p className="mt-2 text-xs text-muted">Luce peut se tromper : vérifie avec ton cours.</p>}
          {ai.remaining != null && ai.state !== 'error' && <p className="text-xs text-muted">{ai.remaining} demandes restantes aujourd’hui.</p>}
          <button type="button" onClick={() => setAi({ state: 'idle', text: '' })} className="mt-2 min-h-[44px] text-xs text-muted underline">Fermer</button>
        </div>
      )}
      {card && (
        <div className="mb-4 flex flex-col gap-2 rounded-2xl border border-line bg-white p-4">
          <input value={card.question} onChange={(e) => setCard({ ...card, question: e.target.value })} aria-label="Question" placeholder="Question" className="min-h-[44px] rounded-xl border border-line px-3 font-bold" />
          <textarea value={card.summary} onChange={(e) => setCard({ ...card, summary: e.target.value })} aria-label="Réponse" rows={5} className="rounded-xl border border-line p-3" />
          <button onClick={saveCard} className="min-h-[44px] rounded-xl bg-leaf font-extrabold text-white">Enregistrer la carte</button>
        </div>
      )}
      <p role="status" className="text-sm font-bold">{note}</p>
      <EditorContent editor={editor} />
    </div>
  )
}
