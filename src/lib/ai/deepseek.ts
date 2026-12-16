import { AIError, type AIEvent, type AIProvider, type AIRequest } from './provider'

const API_URL = 'https://openrouter.ai/api/v1/chat/completions'

/**
 * OpenRouter utilise le format OpenAI Chat Completions.
 * Le modèle openrouter/free choisit automatiquement un modèle gratuit compatible.
 */
export function openrouter(): AIProvider {
  const key = process.env.OPENROUTER_API_KEY
  const model = process.env.OPENROUTER_MODEL ?? 'openrouter/free'

  return {
    name: 'openrouter',
    model,
    async *stream(req: AIRequest): AsyncGenerator<AIEvent> {
      if (!key) throw new AIError('OPENROUTER_API_KEY manquante dans les variables serveur', 500)

      const res = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${key}`,
          'HTTP-Referer': process.env.NEXT_PUBLIC_SITE_URL ?? 'https://luceforstudent.vercel.app',
          'X-Title': 'Luce',
        },
        // N'envoyer que les paramètres OpenAI standard. Certains modèles gratuits
        // rejettent les paramètres de raisonnement spécifiques à un fournisseur.
        body: JSON.stringify({
          model,
          stream: true,
          stream_options: { include_usage: true },
          max_tokens: req.maxTokens,
          temperature: 0.3,
          messages: [
            { role: 'system', content: req.system },
            { role: 'user', content: req.user },
          ],
        }),
        signal: req.signal,
      })

      if (!res.ok || !res.body) {
        const detail = await res.text().catch(() => '')
        // Le corps est journalisé côté serveur pour diagnostiquer les 400/401/402/429.
        console.error('OpenRouter HTTP error', res.status, detail.slice(0, 2000))
        throw new AIError(`OpenRouter a répondu ${res.status}: ${detail.slice(0, 500) || res.statusText}`, res.status)
      }

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      const parseLine = (line: string): AIEvent[] => {
        if (!line.startsWith('data:')) return []
        const data = line.slice(5).trim()
        if (!data || data === '[DONE]') return []
        let json: any
        try { json = JSON.parse(data) } catch { return [] }
        if (json.error) {
          throw new AIError(`OpenRouter stream error: ${json.error.message ?? json.error.code ?? 'unknown error'}`)
        }
        const events: AIEvent[] = []
        const delta = json.choices?.[0]?.delta?.content
        if (typeof delta === 'string' && delta.length) events.push({ type: 'text', text: delta })
        if (json.usage) {
          events.push({
            type: 'usage',
            usage: {
              inputTokens: json.usage.prompt_tokens ?? 0,
              cachedInputTokens: json.usage.prompt_tokens_details?.cached_tokens ?? 0,
              outputTokens: json.usage.completion_tokens ?? 0,
            },
          })
        }
        return events
      }

      try {
        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          buffer += decoder.decode(value, { stream: true })
          const lines = buffer.split('\n')
          buffer = lines.pop() ?? ''
          for (const line of lines) {
            for (const event of parseLine(line.trim())) yield event
          }
        }
        buffer += decoder.decode()
        if (buffer.trim()) {
          for (const event of parseLine(buffer.trim())) yield event
        }
      } finally {
        reader.releaseLock()
      }
    },
  }
}
