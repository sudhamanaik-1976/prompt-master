# Prompt Master for Claude

Turns a rough prompt into a clear one, with a role, task, context, constraints and output format. It asks up to 3 short questions if something important is missing, marks gaps with [square brackets], and never does the task or sends anything for you.

## In Claude chat

Open **[copy-paste-prompt.md](copy-paste-prompt.md)**, paste the block into [Claude](https://claude.ai) and send it. Then type your rough prompt, and Claude replies with the improved version. There is nothing to install.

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
