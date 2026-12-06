---
name: slack
description: >-
  Read, search, and send Slack messages or upload/download images and files as
  the user (without an APP badge) using a lightweight local Node.js CLI and an
  xoxp- user token. Use when the user asks to check Slack, read messages, search
  Slack, send a Slack message, react, edit/delete messages, or attach/download
  files or images.
---

# Slack User CLI

Use [slack.mjs](./scripts/slack.mjs) to interact with Slack on the user's behalf via their `xoxp-` user token. Run commands from this skill's directory (or pass the path to `scripts/slack.mjs` relative to where this skill is installed).

> **Important:** Sending, editing, deleting, reacting, or uploading files acts directly as the user. Always confirm the target channel/recipient and content with the user before running write commands unless they explicitly instructed you to do it right away.

## Commands

```bash
# List channels and DMs (get channel IDs)
node ./scripts/slack.mjs channels

# List users (map user IDs to names)
node ./scripts/slack.mjs users

# Open or find a DM channel ID for a user
node ./scripts/slack.mjs dm --user U12345678

# Read recent messages in a channel or DM (includes attachments, blocks, reactions)
node ./scripts/slack.mjs history --channel C12345678 --limit 20

# Read a thread
node ./scripts/slack.mjs replies --channel C12345678 --ts 1700000000.000100

# Search messages across the workspace
node ./scripts/slack.mjs search --query "deployment"

# Send a message (optionally in a thread; link previews are disabled by default, pass --unfurl to enable)
node ./scripts/slack.mjs send --channel C12345678 --text "Hello!"

# Edit or delete one of your sent messages
node ./scripts/slack.mjs edit --channel C12345678 --ts 1700000000.000100 --text "Updated text"
node ./scripts/slack.mjs delete --channel C12345678 --ts 1700000000.000100

# Add or remove an emoji reaction
node ./scripts/slack.mjs react --channel C12345678 --ts 1700000000.000100 --emoji white_check_mark

# Upload a local image or file
node ./scripts/slack.mjs upload --channel C12345678 --file "./path/to/image.png" --comment "Here is the screenshot"

# Download a Slack file/attachment locally so you can read or view it
node ./scripts/slack.mjs download --file-id F12345678
```

## Token Setup

If the script reports `Missing SLACK_USER_TOKEN`, instruct the user to copy `.env.example` to `.env` in this skill's directory and set `SLACK_USER_TOKEN=xoxp-...` (or set the `SLACK_USER_TOKEN` environment variable).
