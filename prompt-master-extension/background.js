import { buildRequest, parseReply, problem } from './rewrite.js';
import { providerOf } from './providers.js';

// Web pages' content scripts may not read the stored keys.
const locked = chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });

class Failure extends Error {}

async function call(provider, url, options, timeout) {
  let response;
  try {
    response = await fetch(url, { ...options, signal: AbortSignal.timeout(timeout) });
  } catch (error) {
    throw new Failure(error.name === 'TimeoutError'
      ? `${provider.name} took too long to answer.`
      : `Could not reach ${provider.name}. Check your internet connection.`);
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    // Google sometimes wraps its error in a list.
    const error = (Array.isArray(body) ? body[0] : body)?.error ?? {};
    throw new Failure(provider.explain(response.status, error));
  }
  return body ?? {};
}

async function ask(provider, key, model, prompt) {
  // Chrome stops a background script whose request takes over 30 seconds.
  const body = await call(provider, provider.url, {
    method: 'POST',
    headers: provider.headers(key),
    body: JSON.stringify(provider.body(model, prompt)),
  }, 28000);

  const reply = provider.read(body);
  if (reply.declined) throw new Failure(`${provider.name} declined to rewrite this prompt.`);
  if (reply.cut) throw new Failure('The prompt is too long to rewrite.');
  if (reply.failed) throw new Failure(`${provider.name} could not finish the rewrite. Try again in a minute.`);
  return reply.text;
}

async function rewrite(original, answers) {
  await locked;
  const saved = await chrome.storage.local.get(null);
  const provider = providerOf(saved.provider);
  const key = saved[provider.keyName];
  const model = saved[provider.modelName] ?? provider.models[0].id;
  if (!key) return { kind: 'no-key' };

  const source = [original, ...(answers ?? []).map(a => a.answer)].join('\n');
  let fix = '';

  for (let attempt = 0; attempt < 2; attempt++) {
    const parsed = parseReply(await ask(provider, key, model, buildRequest(original, answers, fix)), answers === null);
    if (parsed.kind === 'questions') return parsed;
    fix = parsed.kind === 'bad' ? parsed.why : problem(parsed.text, source, original);
    if (!fix) return parsed;
  }

  return { kind: 'bad', why: `The rewrite broke a rule twice: ${fix}` };
}

// Free: lists models, writes nothing.
async function check(providerId, key) {
  const provider = providerOf(providerId);
  await call(provider, provider.checkUrl, { headers: provider.headers(key) }, 15000);
  return { ok: true };
}

const why = error => (error instanceof Failure ? error.message : 'Something went wrong.');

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
        sendResponse({ kind: 'bad', why: why(error) });
      }
    })();
    return true;
  }

  if (message.type === 'check') {
    (async () => {
      try {
        sendResponse(await check(message.provider, message.key));
      } catch (error) {
        sendResponse({ ok: false, why: why(error) });
      }
    })();
    return true;
  }
});

chrome.action.onClicked.addListener(() => chrome.runtime.openOptionsPage());
chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === 'install') chrome.runtime.openOptionsPage();
});
