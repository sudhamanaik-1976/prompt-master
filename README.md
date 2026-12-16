# Prompt Master

Turns a rough prompt into a clear one, with a role, task, context, constraints and output format. It asks up to 3 short questions if something important is missing, marks gaps with [square brackets], and never does the task or sends anything for you.

Pick the version that suits you:

| Version | Works in | Needs |
|---|---|---|
| [Copy-paste prompt](#1-copy-paste-prompt) | Any AI chat | Nothing |
| [Browser extension](#2-browser-extension) | Claude, ChatGPT, Gemini and Copilot in Chrome or Edge on a computer | Your own Claude or Gemini API key |
| [Claude Code button](#3-claude-code-button) | Claude Code | Claude Code |

## 1. Copy-paste prompt

Open **[copy-paste-prompt.md](copy-paste-prompt.md)**, copy the block into your chat, and add your rough prompt at the end. The AI replies with the improved version.

## 2. Browser extension

Adds a ✨ Prompt Master button above the message box. Click it and your text is rewritten in place, with Undo.

1. **[Download the zip](../../raw/main/prompt-master-extension.zip)** and unzip it somewhere it can stay, such as Documents.
2. Open `chrome://extensions` or `edge://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the `prompt-master-extension` folder.
4. On the settings page that opens, choose Claude or Gemini, paste your own [Claude API key](https://platform.claude.com/settings/keys) or [Gemini API key](https://aistudio.google.com/apikey), and click **Save and check key**.
5. Reload your chat pages.

When you click the button, your text goes to the service you chose, whichever site you are on, and any cost is billed to your API account. Gemini has a free tier with usage limits, but on it Google may use your text to improve its products and people may review it, so don't use it for confidential or personal information. Your key is saved in your browser without encryption, so don't use the extension on a shared computer.

## 3. Claude Code button

Run this in a terminal, then start a new Claude Code session:

```
claude plugin install prompt-master-button --marketplace sudhamanaik-1976/prompt-master
```

Use the ✨ Prompt Master button above the message box, or type `/promptmaster` followed by your rough prompt. Each rewrite counts towards your normal Claude usage.

## Example

**Rough prompt:** write a birthday message for my sister

**Improved:**

```
Role: You are a thoughtful writer who crafts warm, personal birthday messages.

Task: Write a birthday message for my sister.

Context: The message is for my sister's birthday. Her age: [age]. Our relationship and shared memories: [details about us].

Constraints:
- Keep the tone [tone, such as warm, funny, or heartfelt].
- Keep the length at [word count].

Output format: A single birthday message I can send as written.
```

## License

Free to use, change and share under the [MIT License](LICENSE).

Prompt Master is an independent project. It is not made or endorsed by Anthropic, OpenAI, Google or Microsoft.
