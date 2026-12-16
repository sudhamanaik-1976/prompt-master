import { SCHEMA, SYSTEM } from './rewrite.js';

const { additionalProperties, ...PLAIN_SCHEMA } = SCHEMA;

const claude = {
  id: 'claude',
  name: 'Claude',
  keyName: 'apiKey',
  modelName: 'model',
  keyPage: 'https://platform.claude.com/settings/keys',
  keySite: 'Claude Console',
  about: 'API use is billed in the Claude Console, separately from a Claude chat plan.',
  models: [
    { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5 (recommended)' },
    { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5 (cheapest)' },
    { id: 'claude-opus-5-5', label: 'Claude Opus 5.5 (strongest, costs more)' },
  ],
  url: 'https://api.anthropic.com/v1/messages',
  checkUrl: 'https://api.anthropic.com/v1/models?limit=1',
  headers: key => ({
    'content-type': 'application/json',
    'x-api-key': key,
    'anthropic-version': '2026-10-21',
    'anthropic-dangerous-direct-browser-access': 'true',
  }),
  body: (model, prompt) => ({
    model,
    max_tokens: 8000,
    system: SYSTEM,
    messages: [{ role: 'user', content: prompt }],
    output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
  }),
  read: reply => ({
    declined: reply.stop_reason === 'refusal',
    cut: reply.stop_reason === 'max_tokens',
    text: (reply.content ?? []).filter(b => b.type === 'text').map(b => b.text).join(''),
  }),
  explain(status, { message = '' }) {
    if (/credit balance/i.test(message) || status === 402) return 'Your Claude API account has no credit left.';
    if (status === 401) return 'Claude did not accept the API key. Check it in settings.';
    if (status === 403 || status === 404) return 'Your API key cannot use the chosen model. Pick another in settings.';
    if (status === 429) return 'Too many requests, or your spending limit is reached. Try again in a minute.';
    if (status >= 500) return 'Claude is busy right now. Try again in a minute.';
    return `Claude refused the request (error ${status}).`;
  },
};

const BLOCKED = /safety|blocked|prohibited|recitation|blocklist/i;

const gemini = {
  id: 'gemini',
  name: 'Gemini',
  keyName: 'geminiKey',
  modelName: 'geminiModel',
  keyPage: 'https://aistudio.google.com/apikey',
  keySite: 'Google AI Studio',
  about: 'Google has a free tier with limits. On the free tier, Google may use your text to improve its products and people may review it, so do not use it for confidential or personal information. Google\'s terms require you to be 18 or over.',
  models: [
    { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (recommended)' },
    { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (cheaper)' },
  ],
  url: 'https://generativelanguage.googleapis.com/v1/interactions',
  checkUrl: 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1',
  headers: key => ({ 'content-type': 'application/json', 'x-goog-api-key': key }),
  body: (model, prompt) => ({
    model,
    store: false,
    system_instruction: SYSTEM,
    input: prompt,
    generation_config: { thinking_level: 'low', max_output_tokens: 8000 },
    response_format: { type: 'text', mime_type: 'application/json', schema: PLAIN_SCHEMA },
  }),
  read(reply) {
    const errors = JSON.stringify(reply.errors ?? reply.error ?? '');
    return {
      declined: BLOCKED.test(errors),
      cut: reply.status === 'incomplete',
      failed: reply.status !== 'completed',
      text: (reply.steps ?? [])
        .filter(s => s.type === 'model_output')
        .flatMap(s => s.content ?? [])
        .filter(c => c.type === 'text')
        .map(c => c.text)
        .join(''),
    };
  },
  explain(status, { code = '', message = '', details = [] }) {
    const badKey = status === 401 || /API key not valid|API key expired|reported as leaked/i.test(message)
      || details.some?.(d => d.reason === 'API_KEY_INVALID');
    if (badKey) return 'Google did not accept the API key. If you just created it, wait a minute and try again.';
    if (BLOCKED.test(code)) return 'Gemini declined to rewrite this prompt.';
    if (/location/i.test(message)) return 'Google does not offer the Gemini API in your location.';
    if (status === 402) return 'Your Google API account has no credit left.';
    if (status === 429) return 'You have reached Google\'s usage limit. Try again in a minute, or tomorrow if it is the daily limit.';
    if (status === 403 || status === 404) return 'Your API key cannot use the chosen model. Pick another in settings.';
    if (status >= 500) return 'Gemini is busy right now. Try again in a minute.';
    return `Gemini refused the request (error ${status}).`;
  },
};

export const PROVIDERS = [claude, gemini];
export const providerOf = id => PROVIDERS.find(p => p.id === id) ?? claude;
