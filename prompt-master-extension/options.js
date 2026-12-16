import { PROVIDERS, providerOf } from './providers.js';

const $ = id => document.getElementById(id);
const say = text => { $('status').textContent = text; };
const ending = key => (key ? `Saved key ending ${key.slice(-4)}` : '');
const current = () => providerOf($('provider').value);

async function show() {
  const p = current();
  const saved = await chrome.storage.local.get(null);
  $('key-label').textContent = `${p.name} API key`;
  $('key').value = '';
  $('key').placeholder = ending(saved[p.keyName]);
  $('key-page').href = p.keyPage;
  $('key-page').textContent = p.keySite;
  $('about').textContent = p.about;
  $('model').replaceChildren(...p.models.map(m => new Option(m.label, m.id)));
  if (p.models.some(m => m.id === saved[p.modelName])) $('model').value = saved[p.modelName];
  const active = providerOf(saved.provider);
  say(saved[active.keyName] ? `Prompt Master is ready and uses ${active.name}.` : '');
}

$('provider').replaceChildren(...PROVIDERS.map(p => new Option(p.name, p.id)));
$('provider').value = providerOf((await chrome.storage.local.get('provider')).provider).id;
await show();
$('provider').addEventListener('change', show);

$('form').addEventListener('submit', async event => {
  event.preventDefault();
  const p = current();
  const model = $('model').value;
  const saved = await chrome.storage.local.get(p.keyName);
  const key = $('key').value.trim() || saved[p.keyName];
  if (!key) return say('Enter your API key first.');

  say('Checking the key…');
  const result = await chrome.runtime.sendMessage({ type: 'check', provider: p.id, key });
  if (!result.ok) return say(`Not saved. ${result.why}`);

  await chrome.storage.local.set({ provider: p.id, [p.keyName]: key, [p.modelName]: model });
  if (current() === p) {
    $('key').value = '';
    $('key').placeholder = ending(key);
  }
  say(`Saved. Prompt Master now uses ${p.name}. Reload any open chat pages, then look for the button.`);
});

$('remove').addEventListener('click', async () => {
  const p = current();
  await chrome.storage.local.remove(p.keyName);
  await show();
  say(`${p.name} key removed.`);
});
