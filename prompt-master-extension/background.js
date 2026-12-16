import { SCHEMA, SYSTEM, buildRequest, parseReply, problem } from './rewrite.js';

const API = 'https://api.anthropic.com/v1';
export const DEFAULT_MODEL = 'claude-sonnet-5-5';

// Web pages' content scripts may not read the stored key.
const locked = chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });

const headers = key => ({
  'content-type': 'application/json',
  'x-api-key': key,
  'anthropic-version': '2026-10-21',
  'anthropic-dangerous-direct-browser-access': 'true',
});

async function explain(response) {
  let message = '';
  try { message = (await response.json()).error?.message ?? ''; } catch { /* not JSON */ }

  if (/credit balance/i.test(message) || response.status === 402) return 'Your Claude API account has no credit left.';
  if (response.status === 401) return 'Claude did not accept the API key. Check it in settings.';
  if (response.status === 403 || response.status === 404) return 'Your API key cannot use the chosen model. Pick another in settings.';
  if (response.status === 429) return 'Too many requests, or your spending limit is reached. Try again in a minute.';
  if (response.status >= 500) return 'Claude is busy right now. Try again in a minute.';
  return `Claude refused the request (error ${response.status}).`;
}

class Failure extends Error {}

async function ask(key, model, prompt) {
  let response;
  try {
    response = await fetch(`${API}/messages`, {
      method: 'POST',
      headers: headers(key),
      // Chrome stops a background script whose request takes over 30 seconds.
      signal: AbortSignal.timeout(28000),
      body: JSON.stringify({
        model,
        max_tokens: 8000,
        system: SYSTEM,
        messages: [{ role: 'user', content: prompt }],
        output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
      }),
    });
  } catch (error) {
    throw new Failure(error.name === 'TimeoutError' ? 'Claude took too long to answer.' : 'Could not reach Claude. Check your internet connection.');
  }

  if (!response.ok) throw new Failure(await explain(response));

  const reply = await response.json();
  if (reply.stop_reason === 'refusal') throw new Failure('Claude declined to rewrite this prompt.');
  if (reply.stop_reason === 'max_tokens') throw new Failure('The prompt is too long to rewrite.');

  return (reply.content ?? []).filter(b => b.type === 'text').map(b => b.text).join('');
}

async function rewrite(original, answers) {
  await locked;
  const { apiKey, model = DEFAULT_MODEL } = await chrome.storage.local.get(['apiKey', 'model']);
  if (!apiKey) return { kind: 'no-key' };

  const source = [original, ...(answers ?? []).map(a => a.answer)].join('\n');
  let fix = '';

  for (let attempt = 0; attempt < 2; attempt++) {
    const parsed = parseReply(await ask(apiKey, model, buildRequest(original, answers, fix)), answers === null);
    if (parsed.kind === 'questions') return parsed;
    fix = parsed.kind === 'bad' ? parsed.why : problem(parsed.text, source, original);
    if (!fix) return parsed;
  }

  return { kind: 'bad', why: `The rewrite broke a rule twice: ${fix}` };
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id) return;

  if (message.type === 'settings') {
    chrome.runtime.openOptionsPage();
    return;
  }

  if (message.type === 'rewrite') {
    (async () => {
      try {
        sendResponse(await rewrite(message.original, message.answers));
      } catch (error) {
        sendResponse({ kind: 'bad', why: error instanceof Failure ? error.message : 'Something went wrong.' });
      }
    })();
    return true;
  }

  // Free check: lists models, writes nothing.
  if (message.type === 'check') {
    (async () => {
      try {
        const response = await fetch(`${API}/models?limit=1`, { headers: headers(message.key), signal: AbortSignal.timeout(15000) });
        sendResponse(response.ok ? { ok: true } : { ok: false, why: await explain(response) });
      } catch {
        sendResponse({ ok: false, why: 'Could not reach Claude. Check your internet connection.' });
      }
    })();
    return true;
  }
});

chrome.action.onClicked.addListener(() => chrome.runtime.openOptionsPage());
chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === 'install') chrome.runtime.openOptionsPage();
});
