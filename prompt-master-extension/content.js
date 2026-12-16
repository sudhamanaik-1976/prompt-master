(() => {
  // Where each site keeps its message box, most specific first.
  const COPILOT = ['textarea#userInput', 'textarea[data-testid="composer-input"]', '#m365-chat-editor-target-element'];
  const EDITORS = {
    'claude.ai': ['[data-testid="chat-input"][contenteditable="true"]', 'div.ProseMirror[contenteditable="true"]'],
    'chatgpt.com': ['#prompt-textarea', '[data-composer-editor-host] textarea', '[data-composer-editor-host] [contenteditable="true"]'],
    'gemini.google.com': ['rich-textarea .ql-editor[contenteditable="true"]'],
  }[location.hostname] ?? COPILOT;

  // If a site renames its box: the lowest wide text field on the page.
  const ANY = 'textarea, [contenteditable="true"][role="textbox"], [contenteditable="true"].ProseMirror, [contenteditable="true"].ql-editor';

  const wait = ms => new Promise(done => setTimeout(done, ms));
  const visible = el => { const r = el.getBoundingClientRect(); return r.width > 40 && r.height > 8; };
  const wide = el => visible(el) && el.getBoundingClientRect().width >= 240 && !el.readOnly;
  const lowest = (a, b) => b.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom;
  const findEditor = () =>
    EDITORS.flatMap(s => [...document.querySelectorAll(s)]).find(visible)
    ?? [...document.querySelectorAll(ANY)].filter(wide).sort(lowest)[0]
    ?? null;

  function readBox(el) {
    if (el instanceof HTMLTextAreaElement) return el.value;
    const blocks = [...el.children].filter(c => !['SPAN', 'BR', 'A'].includes(c.tagName));
    const text = blocks.length ? blocks.map(c => c.innerText.replace(/\n$/, '')).join('\n') : el.innerText;
    return text.replace(/[​﻿]/g, '').replace(/ /g, ' ');
  }

  // Editors may reflow blank lines or turn "- " into a real list, so only words count.
  const words = text => text.replace(/[^\p{L}\p{N}]+/gu, '');

  // Replaces the text the way a paste does. No key press or button click is ever
  // made on the page, so nothing here can send the message.
  async function writeBox(el, text) {
    el.focus();

    if (el instanceof HTMLTextAreaElement) {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(el, text);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    } else {
      getSelection().selectAllChildren(el);
      await wait(60); // lets the editor notice the selection
      const data = new DataTransfer();
      data.setData('text/plain', text);
      el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
    }

    for (let i = 0; i < 15; i++) {
      const now = findEditor();
      if (now && words(readBox(now)) === words(text)) return true;
      await wait(100);
    }

    return false;
  }

  // ---- the panel ----

  const host = document.createElement('div');
  host.style.cssText = 'all:initial;position:fixed;z-index:2147483000;display:none';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>
    :host { color-scheme: light dark; }
    * { box-sizing: border-box; }
    .panel { font: 14px/1.45 system-ui, sans-serif; color: #1d1b16; background: #fff; border: 1px solid #cfcabf;
      border-radius: 10px; padding: 10px 12px; box-shadow: 0 4px 18px rgb(0 0 0 / .16); max-width: min(520px, 92vw);
      max-height: 60vh; overflow: auto; }
    .panel.bare { padding: 0; border: 0; background: none; box-shadow: none; }
    .row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    p { margin: 0 0 8px; } .row p { margin: 0; flex: 1 1 200px; }
    label { display: block; margin: 0 0 10px; }
    input { font: inherit; color: inherit; width: 100%; margin-top: 4px; padding: 6px 8px; border: 1px solid #a9a397; border-radius: 6px; background: transparent; }
    button { font: inherit; font-size: 13px; color: inherit; background: transparent; border: 1px solid #a9a397; border-radius: 7px; padding: 4px 10px; cursor: pointer; }
    button.main { color: #fff; background: #5b3fd1; border-color: #5b3fd1; font-weight: 600; }
    button:focus-visible, input:focus-visible { outline: 2px solid #8f78f0; outline-offset: 2px; }
    pre { white-space: pre-wrap; font: inherit; max-height: 30vh; overflow: auto; border: 1px solid #cfcabf; border-radius: 6px; padding: 8px; margin: 0 0 8px; }
    @media (prefers-color-scheme: dark) { .panel { color: #eeebe4; background: #26241f; border-color: #55514a; } pre { border-color: #55514a; } }
  </style><div class="panel bare" role="region" aria-label="Prompt Master"></div>`;
  const panel = root.querySelector('.panel');

  // Chat pages listen for typing anywhere; keep the panel's own typing from them.
  for (const type of ['keydown', 'keypress', 'keyup', 'beforeinput', 'input', 'paste', 'copy', 'cut', 'focusin']) {
    window.addEventListener(type, event => {
      if (event.target !== host) return;
      event.stopImmediatePropagation();
      if (type === 'keydown' && event.key === 'Enter' && !event.isComposing && root.activeElement?.tagName === 'INPUT') {
        event.preventDefault();
        panel.querySelector('button.main')?.click();
      }
    }, true);
  }

  const make = (tag, text, props = {}) => Object.assign(document.createElement(tag), { textContent: text, ...props });
  const button = (text, onclick, main) => make('button', text, { type: 'button', onclick, className: main ? 'main' : '' });
  const row = (...items) => { const el = make('div', '', { className: 'row' }); el.append(...items); return el; };

  let finished = false; // the "Improved" note is up

  function show(...items) {
    finished = false;
    panel.className = 'panel';
    panel.replaceChildren(...items);
    place();
  }

  function idle() {
    show(button('✨ Prompt Master', press, true));
    panel.className = 'panel bare';
    place();
  }

  const note = (text, ...buttons) => show(row(make('p', text), ...buttons, button('Dismiss', idle)));

  // ---- the work ----

  let run = 0;

  function cancel() { run += 1; idle(); }

  async function press() {
    const el = findEditor();
    const text = el ? readBox(el) : '';
    if (!text.trim()) return note('Type something in the message box first, then click Prompt Master.', button('✨ Prompt Master', press, true));
    await start(text.trim(), null);
  }

  async function start(original, answers) {
    const mine = ++run;
    show(row(make('p', 'Improving your prompt…'), button('Cancel', cancel)));

    let result;
    try {
      result = await chrome.runtime.sendMessage({ type: 'rewrite', original, answers });
    } catch {
      result = { kind: 'bad', why: 'Prompt Master was updated. Reload this page.' };
    }
    if (mine !== run) return;

    if (result?.kind === 'no-key') {
      return note('Add your Claude API key first.', button('Open settings', () => chrome.runtime.sendMessage({ type: 'settings' }), true));
    }
    if (result?.kind === 'questions') return questions(original, result.questions);
    if (result?.kind === 'prompt') return finish(original, result.text);
    note(`Could not improve it. ${result?.why ?? 'Something went wrong.'} Your original text is unchanged.`, button('Try again', press, true));
  }

  function questions(original, list) {
    const fields = list.map(question => {
      const label = make('label', question);
      const input = make('input', '', { type: 'text', placeholder: 'Your answer (optional)' });
      label.append(input);
      return { question, label, input };
    });
    const go = skip => start(original, fields.map(f => ({ question: f.question, answer: skip ? '' : f.input.value })));
    show(
      make('p', 'Prompt Master needs a little more detail'),
      ...fields.map(f => f.label),
      row(button('Improve prompt', () => go(false), true), button('Skip questions', () => go(true)), button('Cancel', cancel)),
    );
    fields[0].input.focus();
  }

  async function finish(original, improved) {
    const el = findEditor();
    if (!el || readBox(el).trim() !== original) return offer(original, improved, 'The message box changed while I was working, so I left it alone.');

    if (await writeBox(el, improved)) {
      note('Improved. Edit it in the message box, then send it yourself.', button('Undo', async () => {
        const box = findEditor();
        if (box && await writeBox(box, original)) idle();
        else offer(improved, original, 'I could not put your original text back. Here it is.');
      }));
      finished = true;
    } else {
      const box = findEditor();
      const intact = box && readBox(box).trim() === original;
      if (!intact && box) await writeBox(box, original);
      offer(original, improved, 'I could not write to this message box. Copy the new version instead.');
    }
  }

  function offer(original, improved, why) {
    const copy = button('Copy', async () => {
      try { await navigator.clipboard.writeText(improved); copy.textContent = 'Copied'; } catch { copy.textContent = 'Select the text and copy it'; }
    });
    show(
      make('p', why),
      make('pre', improved),
      row(button('Replace my text with this', () => {
        const box = findEditor();
        if (box) finish(readBox(box).trim(), improved);
      }, true), copy, button('Dismiss', idle)),
    );
  }

  // ---- staying beside the message box ----

  // The rounded card around the editor, so the button sits above all of it.
  function card(el) {
    const own = el.getBoundingClientRect();
    for (let up = el.parentElement, i = 0; up && i < 12; up = up.parentElement, i++) {
      const r = up.getBoundingClientRect();
      if (r.height > own.height + 260) break;
      if (parseFloat(getComputedStyle(up).borderTopLeftRadius) >= 12 && r.width >= own.width) return r;
    }
    return own;
  }

  function place() {
    const el = document.body && findEditor();
    if (!el) { host.style.display = 'none'; return; }
    if (finished && !readBox(el).trim()) return idle(); // sent or cleared
    if (!host.isConnected) document.documentElement.append(host);
    const box = card(el);
    host.style.display = 'block';
    host.style.right = `${Math.max(8, document.documentElement.clientWidth - box.right)}px`;
    host.style.bottom = `${Math.max(8, innerHeight - box.top + 6)}px`;
  }

  idle();
  setInterval(place, 300);
  addEventListener('resize', place);
  addEventListener('scroll', place, true);
})();
