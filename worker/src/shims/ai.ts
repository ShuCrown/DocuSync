/**
 * Ai binding stub — keeps the worker's Bindings contract satisfied.
 *
 * The UI no longer exposes AI summary, but the worker still declares the AI
 * binding and the summarize endpoint. Throws a clear error if that endpoint
 * is called in the self-hosted Docker runtime.
 */

export class AIShim {
  async run(): Promise<never> {
    throw new Error('AI binding is unavailable in the self-hosted Docker runtime.')
  }
}
