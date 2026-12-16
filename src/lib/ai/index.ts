import { deepseek } from './deepseek'
import { AIError, type AIProvider, type Usage } from './provider'

// Pour changer de fournisseur : ajouter un fichier qui implémente AIProvider et un cas ici.
export function getProvider(): AIProvider {
  switch (process.env.AI_PROVIDER ?? 'deepseek') {
    case 'deepseek': return deepseek()
    default: throw new AIError('Fournisseur IA inconnu', 500)
  }
}

// Tarifs en USD par million de tokens, modifiables sans toucher au code (vérifie la page de prix du fournisseur).
const price = (key: string, fallback: number) => {
  const v = Number(process.env[key])
  return Number.isFinite(v) && process.env[key] !== undefined ? v : fallback
}
export function costUsd(u: Usage): number {
  const miss = Math.max(0, u.inputTokens - u.cachedInputTokens)
  return (miss * price('AI_PRICE_INPUT_MISS', 0.30) + u.cachedInputTokens * price('AI_PRICE_INPUT_HIT', 0.006) + u.outputTokens * price('AI_PRICE_OUTPUT', 1.20)) / 1_000_000
}
export * from './provider'
