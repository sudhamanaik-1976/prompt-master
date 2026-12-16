# Prompt Master for Claude

Turns a rough prompt into a clear one, with a role, task, context, constraints and output format. It asks up to 3 short questions if something important is missing, marks gaps with [square brackets], and only improves the prompt: nothing is run or sent until you say so.

## In Claude chat

Add it once, and it works in all your chats.

1. **[Download the skill](https://github.com/sudhamanaik-1976/prompt-master/raw/main/prompt-master-skill.zip)**. Don't unzip it.
2. In Claude, open **Plugins** in the sidebar, then choose **Add** > **Upload plugin** and pick the file. If your sidebar says **Customize** instead, go to **Customize** > **Skills** > **+** > **Create skill** > **Upload a skill**.
3. Start a new chat and type `prompt master:` followed by your rough prompt.

```text
prompt master: my team keeps missing deadlines, what do i do
```

Claude asks a few questions if it needs to. Answer like `1a, 2c`, or say `skip`. Then it asks whether you want to see the improved prompt or run it right away.

Skills need code execution turned on in Claude's settings, under **Capabilities**. On a work account, your admin may control this.

**Don't want to install anything?** Use the [copy-paste prompt](copy-paste-prompt.md) instead. It works only in the chat you paste it into.

## In Claude Code

Run this in a terminal, then start a new Claude Code session:

```
claude plugin install prompt-master-button --marketplace sudhamanaik-1976/prompt-master
```

Type a rough prompt and click the ✨ Prompt Master button above the message box. Your text is rewritten in place for you to edit and send. You can also type `/promptmaster` followed by your rough prompt. Each rewrite counts towards your normal Claude usage.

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

Prompt Master is an independent project. It is not made or endorsed by Anthropic.
