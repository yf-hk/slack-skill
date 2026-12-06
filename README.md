# Slack User Skill (`slack-skill`)

A lightweight, zero-dependency Node.js Slack CLI and agent skill powered by a **Slack User OAuth Token (`xoxp-`)**.

Unlike bot-based integrations (`xoxb-`) or third-party connectors, this skill lets your AI agent read, search, message, react, and upload or download files **natively as your own Slack account**:

- **No `APP` badge** or "sent via …" attribution on your messages or uploads
- **Access all your channels & DMs** (public channels, private channels, DMs, group DMs, and workspace search) without inviting a bot into every channel
- **Zero dependencies & zero background processes** — uses Node.js 18+ built-in `fetch`, with no `npm install` and no persistent MCP server
- **Clean link sharing** — link previews (`unfurl_links` / `unfurl_media`) are disabled by default (pass `--unfurl` to enable)
- **Full attachment support** — uploads local images/files via Slack's v2 external upload API and downloads Slack attachments locally

---

## Requirements

- **Node.js 18+** (uses built-in `fetch`, `fs`, and `URLSearchParams`)
- A **Slack User OAuth Token (`xoxp-...`)** from a Slack App in your workspace

---

## Install

Install with the `skills` CLI:

```bash
npx skills add yf-hk/slack-skill
```

Or install globally for all supported agents:

```bash
npx skills add yf-hk/slack-skill -g -a '*' -y
```

Or clone [yf-hk/slack-skill](https://github.com/yf-hk/slack-skill) directly into your agent's skills directory (for example, `~/.gemini/config/skills/slack` or `~/.agents/skills/slack`).

---

## Slack App Setup (Get Your `xoxp-` Token)

1. Open [api.slack.com/apps](https://api.slack.com/apps) and click **Create New App** → **From scratch**.
2. Give your app a name and select your Slack workspace.
3. In the left sidebar, go to **OAuth & Permissions** and scroll down to **User Token Scopes** *(not Bot Token Scopes)*.
4. Add the scopes you need:
   - **Read & Search:** `channels:read`, `channels:history`, `groups:read`, `groups:history`, `im:read`, `im:history`, `mpim:read`, `mpim:history`, `users:read`, `users:read.email`, `search:read`, `files:read`, `pins:read`
   - **Send, Edit, React & Files:** `chat:write`, `files:write`, `im:write`, `mpim:write`, `reactions:write`, `pins:write`
5. Scroll up and click **Install to Workspace** → **Allow**.
6. Copy the **User OAuth Token** starting with `xoxp-`.

> **Note:** If your workspace restricts custom apps, a workspace admin will need to approve the app once.

---

## Configure Your Token

Either set `SLACK_USER_TOKEN` as an environment variable, or copy `.env.example` to `.env` inside the skill directory:

```env
SLACK_USER_TOKEN=xoxp-your-token-here
```

Verify your setup:

```bash
node ./scripts/slack.mjs --help
node ./scripts/slack.mjs channels --limit 5
```

---

## Command Reference

| Command | Description | Example |
| :--- | :--- | :--- |
| `channels` | List public/private channels and DMs | `node ./scripts/slack.mjs channels` |
| `users` | List workspace users and IDs | `node ./scripts/slack.mjs users` |
| `dm` | Open or get a DM channel ID for a user | `node ./scripts/slack.mjs dm --user U12345678` |
| `history` | Read recent messages (with blocks, attachments, reactions, files) | `node ./scripts/slack.mjs history --channel C12345678 --limit 20` |
| `replies` | Read replies in a thread | `node ./scripts/slack.mjs replies --channel C12345678 --ts 1700000000.000100` |
| `search` | Search messages across your workspace | `node ./scripts/slack.mjs search --query "deployment"` |
| `send` | Send a message or thread reply (no preview by default) | `node ./scripts/slack.mjs send --channel C12345678 --text "Hello!"` |
| `edit` | Edit one of your sent messages | `node ./scripts/slack.mjs edit --channel C12345678 --ts 1700000000.000100 --text "Updated"` |
| `delete` | Delete one of your sent messages | `node ./scripts/slack.mjs delete --channel C12345678 --ts 1700000000.000100` |
| `react` | Add or remove (`--remove`) an emoji reaction | `node ./scripts/slack.mjs react --channel C12345678 --ts 1700000000.000100 --emoji white_check_mark` |
| `upload` | Upload a local image or file via Slack's v2 upload API | `node ./scripts/slack.mjs upload --channel C12345678 --file "./image.png" --comment "Screenshot"` |
| `download` | Download a Slack file/attachment locally | `node ./scripts/slack.mjs download --file-id F12345678` |

---

## Security Notes

- **Treat your `xoxp-` token like a password.** It acts with your personal Slack permissions.
- `.gitignore` excludes `.env` and `downloads/` by default so your token and downloaded files are never committed to Git.
