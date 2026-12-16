const $ = id => document.getElementById(id);
const say = text => { $('status').textContent = text; };

(async () => {
  const { apiKey, model } = await chrome.storage.local.get(['apiKey', 'model']);
  if (model) $('model').value = model;
  if (apiKey) {
    $('key').placeholder = `Saved key ending ${apiKey.slice(-4)}`;
    say('A key is saved. Prompt Master is ready.');
  }
})();

$('form').addEventListener('submit', async event => {
  event.preventDefault();
  const typed = $('key').value.trim();
  const { apiKey } = await chrome.storage.local.get('apiKey');
  const key = typed || apiKey;
  if (!key) return say('Enter your API key first.');

  say('Checking the key…');
  const result = await chrome.runtime.sendMessage({ type: 'check', key });
  if (!result.ok) return say(`Not saved. ${result.why}`);

  await chrome.storage.local.set({ apiKey: key, model: $('model').value });
  $('key').value = '';
  $('key').placeholder = `Saved key ending ${key.slice(-4)}`;
  say('Saved. Reload any open chat pages, then look for the Prompt Master button.');
});

$('remove').addEventListener('click', async () => {
  await chrome.storage.local.remove('apiKey');
  $('key').value = '';
  $('key').placeholder = '';
  say('Key removed.');
});
