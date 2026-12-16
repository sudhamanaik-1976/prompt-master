import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Panel } from '../types'
import { SCHEMA, SYSTEM, buildRequest, parseReply, problem } from './rewrite'
import type { Answer, Parsed } from './rewrite'

const IDLE: Panel = { phase: 'idle', original: '', expected: '', questions: [], improved: '', note: '' }
const panel = atom({ plugin: 'prompt-master-button', key: 'panel' } as const, IDLE)

const EMPTY = 'Type something in the message box first, then click Prompt Master.'
const DONE = 'Improved. Edit it in the message box, then send it yourself.'

let stop = new AbortController()
let run = 0
let answers: string[] = []

const show = ($: EngineInterface, next: Partial<Panel>) =>
  update($, panel, () => ({ ...IDLE, ...next }))

// One model call, with a second try if the reply breaks a rule.
async function rewrite($: EngineInterface, original: string, given: Answer[] | null, signal: AbortSignal): Promise<Parsed> {
  const source = [original, ...(given ?? []).map(a => a.answer)].join('\n')
  let fix = ''

  for (let attempt = 0; attempt < 2; attempt++) {
    const reply = await $.model.complete(
      {
        model: 'sonnet',
        system: SYSTEM,
        prompt: buildRequest(original, given, fix),
        schema: SCHEMA,
        effort: 'low',
        maxTokens: 8000,
        timeoutMs: 90000,
      },
      { signal },
    )

    if (!reply.isAnswered) {
      return { kind: 'bad', why: reply.reason === 'api-error' ? `Claude returned an error (${reply.error}).` : 'Claude did not answer in time.' }
    }

    const parsed = parseReply(reply.text, given === null)

    if (parsed.kind === 'questions') {
      return parsed
    }

    fix = parsed.kind === 'bad' ? parsed.why : problem(parsed.text, source, original)

    if (!fix) {
      return parsed
    }
  }

  return { kind: 'bad', why: `The rewrite broke a rule twice: ${fix}` }
}

// Writes the box only if it still holds what it held when the work began.
async function place($: EngineInterface, now: Pick<Panel, 'original' | 'expected' | 'improved'>) {
  const box = await $.prompt.read()

  if (box.text.trim() !== now.expected.trim()) {
    await show($, { ...now, phase: 'ready', note: 'The message box changed while I was working, so I left it alone.' })

    return
  }

  const filled = await $.prompt.fill({ text: now.improved })

  await show($, filled.isFilled
    ? { ...now, phase: 'done', note: DONE }
    : { ...now, phase: 'ready', note: 'I could not write to the message box.' })
}

async function start($: EngineInterface, original: string, expected: string, given: Answer[] | null) {
  stop.abort()
  stop = new AbortController()
  const mine = ++run
  await show($, { phase: 'working', original, expected })

  let result: Parsed

  try {
    result = await rewrite($, original, given, stop.signal)
  } catch {
    result = { kind: 'bad', why: 'The request could not be sent.' }
  }

  // Cancelled, sent, or started again meanwhile.
  if (mine !== run) return

  try {
    if (result.kind === 'questions') {
      answers = result.questions.map(() => '')
      await show($, { phase: 'asking', original, expected, questions: result.questions })
    } else if (result.kind === 'prompt') {
      await place($, { original, expected, improved: result.text })
    } else {
      await failed($, original, expected, result.why)
    }
  } catch {
    await failed($, original, expected, 'Something went wrong.')
  }
}

async function failed($: EngineInterface, original: string, expected: string, why: string) {
  await giveBack($, original, expected)
  await show($, { phase: 'note', note: `Could not improve it. ${why} Your original text is unchanged.` })
}

// A typed /promptmaster takes the text out of the box: put it back.
async function giveBack($: EngineInterface, original: string, expected: string) {
  if (expected === '' && (await $.prompt.read()).text.trim() === '') {
    await $.prompt.fill({ text: original })
  }
}

async function press($: EngineInterface) {
  const { text } = await $.prompt.read()

  if (text.trim() === '') {
    await show($, { phase: 'note', note: EMPTY })

    return
  }

  await start($, text, text, null)
}

async function cancel($: EngineInterface) {
  const now = await read($, panel)
  run += 1
  stop.abort()
  await giveBack($, now.original, now.expected)
  await show($, {})
}

async function answer($: EngineInterface) {
  const now = await read($, panel)
  if (now.phase !== 'asking') return
  await start($, now.original, now.expected, now.questions.map((question, i) => ({ question, answer: answers[i] ?? '' })))
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'promptmaster',
      description: 'Prompt Master: improve the rough prompt typed after the command. It never sends.',
    })
    // A rewrite cut off by a reload or restart cannot finish.
    await update($, panel, now => (now.phase === 'working' ? IDLE : now))

    return next(e)
  })

  on('command.run', { command: 'promptmaster' }, async ($, e) => {
    const rough = e.args.trim()

    if (!rough) {
      const text = 'Type something after the command, for example: /promptmaster write a post about my bakery'

      return { text, isTextDisplayOnly: true }
    }

    await start($, rough, '', null)
    const now = await read($, panel)
    const text =
      now.phase === 'asking' ? `Please answer above the message box:\n${now.questions.map(q => `- ${q}`).join('\n')}`
      : now.phase === 'ready' ? `${now.note}\n\n${now.improved}`
      : now.note || 'Cancelled.'

    return { text, isTextDisplayOnly: true }
  })

  // Sending a message closes the row; the message itself passes untouched.
  on('prompt.submit', async ($, e, next) => {
    if (e.origin.kind === 'composer' && (await read($, panel)).phase !== 'idle') {
      run += 1
      stop.abort()
      await show($, {})
    }

    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)

    const now = await read($, panel)
    const { Box, Button, Input, Text } = $.ui.resolve(e)
    const main = <Button key="improve" label="✨ Prompt Master" onPress={() => press($)} />
    const close = <Button key="close" label="Dismiss" onPress={() => show($, {})} />

    if (now.phase === 'working') {
      return (
        <Box gap={1}>
          <Text>Prompt Master is improving your prompt…</Text>
          <Button key="cancel" label="Cancel" onPress={() => cancel($)} />
        </Box>
      )
    }

    if (now.phase === 'asking') {
      return (
        <Box flexDirection="column">
          <Text bold>Prompt Master needs a little more detail</Text>
          {now.questions.map((question, i) => (
            <Box key={`row-${i}`} flexDirection="column">
              <Text>{question}</Text>
              <Input
                key={`answer-${i}`}
                placeholder="Your answer (optional)"
                value={answers[i] ?? ''}
                onInput={value => { answers[i] = value }}
                onSubmit={value => { answers[i] = value }}
              />
            </Box>
          ))}
          <Box gap={1}>
            <Button key="go" label="Improve prompt" variant="primary" onPress={() => answer($)} />
            <Button key="skip" label="Skip questions" onPress={() => { answers = []; return answer($) }} />
            <Button key="cancel" label="Cancel" onPress={() => cancel($)} />
          </Box>
        </Box>
      )
    }

    if (now.phase === 'ready') {
      return (
        <Box flexDirection="column">
          <Text>{now.note}</Text>
          <Text dimColor>{now.improved}</Text>
          <Box gap={1}>
            <Button
              key="use"
              label="Replace my text with this"
              variant="primary"
              onPress={async () => {
                const box = await $.prompt.read()
                await place($, { original: box.text || now.original, expected: box.text, improved: now.improved })
              }}
            />
            <Button key="copy" label="Copy" onPress={() => $.ui.copy({ text: now.improved, surface: e.surface })} />
            {close}
          </Box>
        </Box>
      )
    }

    if (now.phase === 'done') {
      return (
        <Box gap={1}>
          <Text>{now.note}</Text>
          <Button
            key="undo"
            label="Undo"
            onPress={async () => {
              const filled = await $.prompt.fill({ text: now.original })
              if (filled.isFilled) await show($, {})
            }}
          />
          {main}
        </Box>
      )
    }

    if (now.phase === 'note') {
      return (
        <Box gap={1}>
          {main}
          <Text>{now.note}</Text>
          {close}
        </Box>
      )
    }

    return <Box>{main}</Box>
  })
}
