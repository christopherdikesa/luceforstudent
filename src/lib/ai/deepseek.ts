import { AIError, type AIEvent, type AIProvider, type AIRequest } from './provider'

// L'API DeepSeek reprend le format OpenAI (chat/completions en streaming).
export function deepseek(): AIProvider {
  const key = process.env.DEEPSEEK_API_KEY
  const base = process.env.DEEPSEEK_BASE_URL ?? 'https://api.deepseek.com'
  const model = process.env.DEEPSEEK_MODEL ?? 'deepseek-flash'

  return {
    name: 'deepseek',
    model,
    async *stream(req: AIRequest): AsyncGenerator<AIEvent> {
      if (!key) throw new AIError('DEEPSEEK_API_KEY manquante', 500)
      const res = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model, stream: true, stream_options: { include_usage: true }, max_tokens: req.maxTokens, temperature: 0.3, ...(base.includes('openrouter.ai') ? { reasoning: { effort: 'none' } } : { thinking: { type: 'disabled' } }),
          messages: [{ role: 'system', content: req.system }, { role: 'user', content: req.user }],
        }),
        signal: req.signal,
      })
      if (!res.ok || !res.body) throw new AIError(`DeepSeek a répondu ${res.status}`, res.status)

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() ?? ''
        for (const line of lines) {
          if (!line.startsWith('data:')) continue
          const data = line.slice(5).trim()
          if (!data || data === '[DONE]') continue
          let json: any
          try { json = JSON.parse(data) } catch { continue }
          if (json.error) throw new AIError(`Erreur du fournisseur : ${json.error.message ?? json.error.code}`)
          const delta = json.choices?.[0]?.delta?.content
          if (delta) yield { type: 'text', text: delta }
          if (json.usage) {
            const hit = json.usage.prompt_cache_hit_tokens ?? 0
            const miss = json.usage.prompt_cache_miss_tokens ?? Math.max(0, (json.usage.prompt_tokens ?? 0) - hit)
            yield { type: 'usage', usage: { inputTokens: hit + miss, cachedInputTokens: hit, outputTokens: json.usage.completion_tokens ?? 0 } }
          }
        }
      }
    },
  }
}
