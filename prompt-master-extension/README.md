# Prompt Master for Chrome and Edge

Adds a Prompt Master button above the message box in Claude, ChatGPT, Gemini and Microsoft Copilot on the web. Click it and your rough prompt is rewritten with a role, task, context, constraints and output format. It never sends the message.

## Install

1. Unzip this folder somewhere it can stay, such as Documents. The browser loads it from there each time.
2. Open `chrome://extensions` (or `edge://extensions`).
3. Turn on **Developer mode**.
4. Choose **Load unpacked** and pick the `prompt-master-extension` folder.
5. In the settings page that opens, choose Claude or Gemini, paste your own API key for it and choose **Save and check key**. Create a key at https://platform.claude.com/settings/keys (Claude) or https://aistudio.google.com/apikey (Gemini, which has a free tier).
6. Reload any open chat pages.

To change the service, key or model later, click the Prompt Master icon in the browser toolbar.

## Privacy and cost

- Your text goes to the service you chose, Claude or Gemini, only when you click the button. That includes your answers to its questions.
- **Gemini free tier:** Google may use your text to improve its products, and people may review it. Don't use it for confidential or personal information. Google's terms also require users to be 18 or over.
- Keys are saved in this browser without encryption. Don't share them, and don't use the extension on a shared computer.
- Clicks are billed to your own Claude or Google API account, not to a chat plan. Google's free tier has usage limits.
