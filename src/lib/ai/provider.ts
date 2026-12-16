// Interface commune à tous les fournisseurs d'IA : le reste de l'application ne dépend jamais d'un fournisseur précis.
export type Usage = { inputTokens: number; cachedInputTokens: number; outputTokens: number }
export type AIEvent = { type: 'text'; text: string } | { type: 'usage'; usage: Usage }
export type AIRequest = { system: string; user: string; maxTokens: number; signal?: AbortSignal }

export interface AIProvider {
  name: string
  model: string
  stream(req: AIRequest): AsyncGenerator<AIEvent>
}

export class AIError extends Error {
  constructor(message: string, public status?: number) { super(message) }
}
