# Prompt Master for Chrome and Edge

Adds a Prompt Master button above the message box in Claude, ChatGPT, Gemini and Microsoft Copilot on the web. Click it and your rough prompt is rewritten with a role, task, context, constraints and output format. It never sends the message.

## Install

1. Unzip this folder somewhere it can stay, such as Documents. The browser loads it from there each time.
2. Open `chrome://extensions` (or `edge://extensions`).
3. Turn on **Developer mode**.
4. Choose **Load unpacked** and pick the `prompt-master-extension` folder.
5. In the settings page that opens, paste your own Claude API key and choose **Save and check key**. Create a key at https://platform.claude.com/settings/keys.
6. Reload any open chat pages.

To change the key or model later, click the Prompt Master icon in the browser toolbar.

## Privacy and cost

- Your text goes to Claude's API only when you click the button. That includes your answers to its questions.
- The key is saved in this browser without encryption. Don't share it, and don't use the extension on a shared computer.
- Each click is billed to your Claude API account, not to a Claude chat plan.
