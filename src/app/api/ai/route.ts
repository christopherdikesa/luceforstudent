import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { AIError, costUsd, getProvider, type AIEvent, type Usage } from '@/lib/ai'
import { createAdmin } from '@/lib/supabase/admin'
import { MODES, SYSTEM, buildUserPrompt, type Mode } from '@/lib/ai/prompts'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const err = (error: string, status: number) => NextResponse.json({ error }, { status })
const num = (v: string | undefined, d: number) => (v && Number.isFinite(Number(v)) ? Number(v) : d)

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return err('Connecte-toi pour utiliser le tuteur.', 401)

  let body: { mode?: string; text?: string }
  try { body = await request.json() } catch { return err('Requête invalide.', 400) }
  const mode = body.mode as Mode
  const text = typeof body.text === 'string' ? body.text.trim() : ''
  if (!MODES.includes(mode)) return err('Action inconnue.', 400)
  if (!text) return err('Sélectionne d’abord un passage de ton cours.', 400)
  if (text.length > 4000) return err('Ce passage est trop long. Sélectionnes-en une partie (4 000 caractères maximum).', 400)

  const { data: profile } = await supabase.from('profiles').select('level').eq('id', user.id).maybeSingle()
  const provider = getProvider()
  const admin = createAdmin()
  const dailyLimit = num(process.env.AI_DAILY_LIMIT_PER_USER, 20)
  const maxTokens = num(process.env.AI_MAX_OUTPUT_TOKENS, 800)

  // Coût maximal estimé, réservé avant l'appel puis remplacé par le coût réel.
  const reserved = costUsd({ inputTokens: 3000, cachedInputTokens: 0, outputTokens: maxTokens })
  const { data: quota, error } = await admin.rpc('ai_reserve', { p_user: user.id, p_daily: dailyLimit, p_budget: num(process.env.AI_MONTHLY_BUDGET_USD, 20), p_cost: reserved, p_feature: mode, p_provider: provider.name, p_model: provider.model })
  if (quota?.status === 'budget') return err('Le tuteur est en pause pour le moment. Réessaie plus tard.', 503)
  if (quota?.status === 'daily') return err(`Tu as utilisé tes ${dailyLimit} demandes du jour. Elles reviennent demain.`, 429)
  if (error || quota?.status !== 'ok') return err('Le tuteur est indisponible. Réessaie dans un instant.', 500)

  const record = async (status: 'ok' | 'failed', usage?: Usage) => {
    // Sans chiffres d'usage après une interruption, on garde l'estimation.
    const cost = usage ? costUsd(usage) : status === 'ok' || request.signal.aborted ? reserved : 0
    await admin.from('ai_usage').update({ status, cost_usd: cost,
      input_tokens: usage?.inputTokens ?? 0, cached_input_tokens: usage?.cachedInputTokens ?? 0, output_tokens: usage?.outputTokens ?? 0,
    }).eq('id', quota.id)
  }

  const events = provider.stream({ system: SYSTEM, user: buildUserPrompt(mode, text, profile?.level ?? 'etudiant'), maxTokens, signal: request.signal })

  // On attend le premier texte : une réponse vide devient une erreur visible et n'est pas décomptée.
  let first: IteratorResult<AIEvent>
  let early: Usage | undefined
  try {
    first = await events.next()
    while (!first.done && first.value.type !== 'text') {
      early = first.value.usage
      first = await events.next()
    }
    if (first.done) throw new AIError(`Réponse vide du modèle ${provider.model}`)
  } catch (e) {
    await record('failed', early)
    console.error('AI provider error', e instanceof AIError ? e.message : e)
    return err('Le tuteur n’a rien répondu. Réessaie dans un instant.', 502)
  }

  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    async start(controller) {
      let usage: Usage | undefined
      let produced = false
      const handle = (ev: AIEvent) => {
        if (ev.type === 'text') { produced = true; controller.enqueue(encoder.encode(ev.text)) } else usage = ev.usage
      }
      try {
        if (!first.done) handle(first.value)
        for await (const ev of { [Symbol.asyncIterator]: () => events }) handle(ev)
        await record(produced ? 'ok' : 'failed', usage)
      } catch {
        await record(produced ? 'ok' : 'failed', usage)
      } finally { try { controller.close() } catch { /* client déjà parti */ } }
    },
  })
  return new Response(stream, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'x-ai-remaining': String(Math.max(0, dailyLimit - quota.used)) },
  })
}
