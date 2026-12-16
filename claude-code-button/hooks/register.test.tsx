import { expect, test } from 'claude-code/testing'

const BAND = {
  plugin: 'prompt-master-button',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 20, bodyColumns: 100,
    scroll: { offset: 0, bodyRows: 19 }, view: {},
  },
  surface: 'desktop',
} as const

const USAGE = { input_tokens: 1, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 }
const FIELDS = {
  questions: [] as string[], role: 'You are a writer.', task: 'Write a post.', context: 'It is for [audience].',
  constraints: ['Use plain English.'], output_format: 'A post of [length].',
}
const ROUGH = 'write a post'

// Stands for the app: a message box, the model, and a trap for anything sent.
function world(on: any, text: string, replies: any[], during?: (box: any) => void, canFill = true) {
  const seen = { box: { text, cursor: 0 }, fills: [] as string[], asks: [] as any[], sent: 0 }
  on('prompt.read', () => ({ value: { ...seen.box } }))
  on('prompt.fill', (_: any, e: any) => {
    if (!canFill) return { isFilled: false, refusal: 'unanswered' }
    seen.fills.push(e.text)
    seen.box = { text: e.text, cursor: e.text.length }
    return { isFilled: true }
  })
  on('prompt.submit', (_: any, e: any) => { seen.sent += 1; return { text: e.text } })
  on('command.register', () => ({ value: { command: 'promptmaster' } }))
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }))
  on('model.complete', (_: any, e: any) => {
    seen.asks.push(e)
    during?.(seen.box)
    const r = replies.shift()
    if (r === 'fail') return { value: { isAnswered: false, reason: 'api-error', status: 529, error: 'overloaded', usage: USAGE } }
    return { value: { isAnswered: true, text: typeof r === 'string' ? r : JSON.stringify(r), usage: USAGE } }
  })
  return seen
}

const SECTIONS = ['Role: ', 'Task: ', 'Context: ', 'Constraints:\n- ', 'Output format: ']

for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
  test(`a click puts all five parts in the box and sends nothing (${surface})`, async ($, on) => {
    const seen = world(on, ROUGH, [FIELDS])
    const ui = await $.ui.mount({ ...BAND, surface })
    await ui.press({ key: 'improve' })
    expect(seen.fills).toHaveLength(1)
    for (const s of SECTIONS) expect(seen.box.text).toContain(s)
    expect(seen.sent).toBe(0)
    await ui.press({ key: 'undo' })
    expect(seen.box.text).toBe(ROUGH)
    await ui.unmount()
  })
}

test('an empty box asks for text and calls no model', async ($, on) => {
  const seen = world(on, '  \n', [FIELDS])
  const ui = await $.ui.mount(BAND)
  await ui.press({ key: 'improve' })
  expect(await ui.find({ type: 'Text', text: /Type something/ })).toBeDefined()
  expect(seen.asks).toHaveLength(0)
  expect(seen.fills).toHaveLength(0)
  await ui.unmount()
})

test('it asks at most 3 questions, then uses the answers', async ($, on) => {
  const seen = world(on, ROUGH, [{ ...FIELDS, questions: ['A?', 'B?', 'C?', 'D?'] }, FIELDS])
  const ui = await $.ui.mount(BAND)
  await ui.press({ key: 'improve' })
  expect(await ui.findAll({ type: 'Input' })).toHaveLength(3)
  expect(seen.box.text).toBe(ROUGH)
  await ui.input({ key: 'answer-0', text: 'bakery owners', kind: 'change' })
  await ui.press({ key: 'go' })
  expect(seen.asks[1].prompt).toContain('A: bakery owners')
  expect(seen.asks[1].prompt).toContain('A: (skipped)')
  expect(seen.box.text).toContain('Role: ')
  await ui.unmount()
})

test('questions can be skipped or cancelled', async ($, on) => {
  const q = { ...FIELDS, questions: ['A?'] }
  const seen = world(on, ROUGH, [q, q, FIELDS])
  const ui = await $.ui.mount(BAND)
  await ui.press({ key: 'improve' })
  await ui.press({ key: 'cancel' })
  expect(seen.box.text).toBe(ROUGH)
  await ui.press({ key: 'improve' })
  await ui.press({ key: 'skip' })
  expect(seen.box.text).toContain('Role: ')
  await ui.unmount()
})

for (const [name, replies] of [
  ['an API error', ['fail']],
  ['nonsense', ['nope', 'nope']],
  ['missing parts', [{ ...FIELDS, role: '' }, { ...FIELDS, role: '' }]],
  ['invented numbers', [{ ...FIELDS, task: 'Write 500 words.' }, { ...FIELDS, task: 'Write 500 words.' }]],
] as const) {
  test(`${name} leaves the original text`, async ($, on) => {
    const seen = world(on, ROUGH, [...replies])
    const ui = await $.ui.mount(BAND)
    await ui.press({ key: 'improve' })
    expect(seen.box.text).toBe(ROUGH)
    expect(seen.fills).toHaveLength(0)
    expect(await ui.find({ type: 'Text', text: /original text is unchanged/ })).toBeDefined()
    await ui.unmount()
  })
}

test('a broken rule is retried once with the reason', async ($, on) => {
  const seen = world(on, 'write a post, see https://a.example/x', [FIELDS, { ...FIELDS, context: 'See https://a.example/x' }])
  const ui = await $.ui.mount(BAND)
  await ui.press({ key: 'improve' })
  expect(seen.asks[1].prompt).toContain('it dropped https://a.example/x')
  expect(seen.box.text).toContain('https://a.example/x')
  await ui.unmount()
})

test('text typed while it works is never overwritten', async ($, on) => {
  const seen = world(on, ROUGH, [FIELDS], box => { box.text = 'write a post about cats' })
  const ui = await $.ui.mount(BAND)
  await ui.press({ key: 'improve' })
  expect(seen.box.text).toBe('write a post about cats')
  await ui.press({ key: 'use' })
  expect(seen.box.text).toContain('Role: ')
  await ui.press({ key: 'undo' })
  expect(seen.box.text).toBe('write a post about cats')
  await ui.unmount()
})

test('a box that refuses the text keeps the original', async ($, on) => {
  const seen = world(on, ROUGH, [FIELDS], undefined, false)
  const ui = await $.ui.mount(BAND)
  await ui.press({ key: 'improve' })
  expect(seen.box.text).toBe(ROUGH)
  expect(await ui.find({ key: 'copy' })).toBeDefined()
  await ui.unmount()
})

const typed = (args: string) =>
  ({ command: 'promptmaster', args, origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } }) as any

test('the command fills the box, and gives the text back on failure', async ($, on) => {
  const seen = world(on, '', [FIELDS, 'fail'])
  await $.command.run(typed(ROUGH))
  expect(seen.box.text).toContain('Role: ')
  seen.box = { text: '', cursor: 0 }
  const out = await $.command.run(typed(ROUGH))
  expect(seen.box.text).toBe(ROUGH)
  expect(out.text).toContain('Could not improve')
  expect((await $.command.run(typed(''))).text).toContain('Type something')
  expect(seen.sent).toBe(0)
})
