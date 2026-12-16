export type Phase = 'idle' | 'working' | 'asking' | 'ready' | 'done' | 'note'

export type Panel = {
  phase: Phase
  /** The person's own words, kept so nothing is ever lost. */
  original: string
  /** What the message box held when the rewrite began. */
  expected: string
  questions: string[]
  improved: string
  note: string
}

declare module 'claude-code' {
  interface PluginState {
    'prompt-master-button': { panel: Panel }
  }
}
