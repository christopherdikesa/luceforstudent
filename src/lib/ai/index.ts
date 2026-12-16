import { openrouter } from './deepseek'
import { AIError, type AIProvider, type Usage } from './provider'

// Le fournisseur est configurable sans modifier les routes ni les composants.
export function getProvider(): AIProvider {
  switch (process.env.AI_PROVIDER ?? 'openrouter') {
    case 'openrouter': return openrouter()
    default: throw new AIError('Fournisseur IA inconnu. Valeur attendue : openrouter.', 500)
  }
}

// OpenRouter free ne facture pas les tokens. Les autres fournisseurs/modèles
// conservent les tarifs configurables ci-dessous.
const price = (key: string, fallback: number) => {
  const v = Number(process.env[key])
  return Number.isFinite(v) && process.env[key] !== undefined ? v : fallback
}
export function costUsd(u: Usage): number {
  const model = process.env.OPENROUTER_MODEL ?? 'openrouter/free'
  if ((process.env.AI_PROVIDER ?? 'openrouter') === 'openrouter' && (model === 'openrouter/free' || model.endsWith(':free'))) return 0
  const miss = Math.max(0, u.inputTokens - u.cachedInputTokens)
  return (miss * price('AI_PRICE_INPUT_MISS', 0.30) + u.cachedInputTokens * price('AI_PRICE_INPUT_HIT', 0.006) + u.outputTokens * price('AI_PRICE_OUTPUT', 1.20)) / 1_000_000
}
export * from './provider'
