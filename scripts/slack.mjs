#!/usr/bin/env node
/**
 * Lightweight zero-dependency Slack CLI for User OAuth Tokens (xoxp-).
 * Uses Node.js built-in fetch (Node 18+).
 *
 * Token lookup order:
 *   1. SLACK_USER_TOKEN environment variable
 *   2. ../.env file next to this skill (SLACK_USER_TOKEN=xoxp-...)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ENV_PATH = path.resolve(__dirname, "..", ".env");

function loadToken() {
  if (process.env.SLACK_USER_TOKEN) {
    return process.env.SLACK_USER_TOKEN.trim();
  }
  if (fs.existsSync(ENV_PATH)) {
    const lines = fs.readFileSync(ENV_PATH, "utf8").split(/\r?\n/);
    for (const raw of lines) {
      const line = raw.trim();
      if (!line || line.startsWith("#")) continue;
      if (line.startsWith("SLACK_USER_TOKEN=")) {
        return line.slice("SLACK_USER_TOKEN=".length).trim().replace(/^["']|["']$/g, "");
      }
      if (line.startsWith("xoxp-")) {
        return line;
      }
    }
  }
  return "";
}

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith("--")) {
        args[key] = next;
        i++;
      } else {
        args[key] = true;
      }
    } else {
      args._.push(a);
    }
  }
  return args;
}

async function slackGet(token, method, params = {}) {
  const url = new URL(`https://slack.com/api/${method}`);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") {
      url.searchParams.set(k, String(v));
    }
  }
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  if (!data.ok) {
    throw new Error(`Slack API ${method} failed: ${data.error || JSON.stringify(data)}`);
  }
  return data;
}

async function slackPostJson(token, method, body) {
  const res = await fetch(`https://slack.com/api/${method}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json; charset=utf-8",
    },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!data.ok) {
    throw new Error(`Slack API ${method} failed: ${data.error || JSON.stringify(data)}`);
  }
  return data;
}

async function slackPostForm(token, method, params) {
  const body = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") {
      body.set(k, String(v));
    }
  }
  const res = await fetch(`https://slack.com/api/${method}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });
  const data = await res.json();
  if (!data.ok) {
    throw new Error(`Slack API ${method} failed: ${data.error || JSON.stringify(data)}`);
  }
  return data;
}

function printHelp() {
  console.log(`Usage: node slack.mjs <command> [options]

Commands:
  channels [--types public_channel,private_channel,mpim,im] [--limit 200]
      List channels, private groups, and DMs accessible to your user.

  users [--limit 200]
      List workspace users (IDs, names, display names).

  history --channel <ID> [--limit 20]
      Read recent messages in a channel or DM (includes attachments & blocks).

  replies --channel <ID> --ts <THREAD_TS> [--limit 50]
      Read replies in a thread (includes attachments & blocks).

  search --query <TEXT> [--count 20]
      Search messages across your Slack workspace.

  dm --user <USER_ID>
      Open or find the DM channel ID (D...) for a user.

  send --channel <ID> --text <MESSAGE> [--thread <TS>] [--unfurl]
      Send a message as your user (no APP badge, link previews off by default).

  edit --channel <ID> --ts <TS> --text <MESSAGE>
      Edit one of your sent messages.

  delete --channel <ID> --ts <TS>
      Delete one of your sent messages.

  react --channel <ID> --ts <TS> --emoji <NAME> [--remove]
      Add or remove an emoji reaction on a message (e.g. white_check_mark).

  upload --channel <ID> --file <PATH> [--comment <TEXT>] [--title <TITLE>] [--thread <TS>]
      Upload a local image or file as your user via Slack's v2 upload API.

  download --file-id <FILE_ID> [--out <PATH>]
      Download a Slack file/attachment locally so it can be read or viewed.

Token configuration:
  Set SLACK_USER_TOKEN=xoxp-... in your environment or in:
  ${ENV_PATH}`);
}

function formatMessage(m) {
  const out = {
    ts: m.ts,
    user: m.user || m.bot_id,
    text: m.text,
  };
  if (m.thread_ts) out.thread_ts = m.thread_ts;
  if (m.reply_count) out.reply_count = m.reply_count;
  if (m.files?.length) {
    out.files = m.files.map((f) => ({
      id: f.id,
      name: f.name,
      mimetype: f.mimetype,
      size: f.size,
    }));
  }
  if (m.attachments?.length) {
    out.attachments = m.attachments.map((a) => ({
      title: a.title,
      pretext: a.pretext,
      text: a.text || a.fallback,
      title_link: a.title_link,
    }));
  }
  if (m.blocks?.length) {
    out.blocks = m.blocks;
  }
  if (m.reactions?.length) {
    out.reactions = m.reactions.map((r) => ({ name: r.name, count: r.count }));
  }
  return out;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const cmd = args._[0];

  if (!cmd || args.help || args.h || cmd === "help") {
    printHelp();
    return;
  }

  const token = loadToken();
  if (!token) {
    console.error(
      `Error: Missing SLACK_USER_TOKEN. Set it as an environment variable or add SLACK_USER_TOKEN=xoxp-... to ${ENV_PATH}`
    );
    process.exit(1);
  }

  switch (cmd) {
    case "channels": {
      const channels = [];
      let cursor = "";
      do {
        const data = await slackGet(token, "conversations.list", {
          types: args.types || "public_channel,private_channel,mpim,im",
          limit: args.limit || 200,
          exclude_archived: "true",
          cursor,
        });
        channels.push(...(data.channels || []));
        cursor = args.limit ? "" : data.response_metadata?.next_cursor || "";
      } while (cursor);
      const out = channels.map((c) => ({
        id: c.id,
        name: c.name || (c.user ? `dm:${c.user}` : c.id),
        is_private: Boolean(c.is_private),
        is_im: Boolean(c.is_im),
        is_mpim: Boolean(c.is_mpim),
        user: c.user || undefined,
      }));
      console.log(JSON.stringify(out, null, 2));
      break;
    }

    case "users": {
      const members = [];
      let cursor = "";
      do {
        const data = await slackGet(token, "users.list", {
          limit: args.limit || 200,
          cursor,
        });
        members.push(...(data.members || []));
        cursor = args.limit ? "" : data.response_metadata?.next_cursor || "";
      } while (cursor);
      const out = members
        .filter((u) => !u.deleted)
        .map((u) => ({
          id: u.id,
          name: u.name,
          real_name: u.real_name,
          display_name: u.profile?.display_name || "",
        }));
      console.log(JSON.stringify(out, null, 2));
      break;
    }

    case "history": {
      if (!args.channel) throw new Error("--channel <ID> is required");
      const data = await slackGet(token, "conversations.history", {
        channel: args.channel,
        limit: args.limit || 20,
      });
      console.log(JSON.stringify((data.messages || []).map(formatMessage), null, 2));
      break;
    }

    case "replies": {
      if (!args.channel || !args.ts) throw new Error("--channel <ID> and --ts <TS> are required");
      const data = await slackGet(token, "conversations.replies", {
        channel: args.channel,
        ts: args.ts,
        limit: args.limit || 50,
      });
      console.log(JSON.stringify((data.messages || []).map(formatMessage), null, 2));
      break;
    }

    case "search": {
      if (!args.query) throw new Error("--query <TEXT> is required");
      const data = await slackGet(token, "search.messages", {
        query: args.query,
        count: args.count || 20,
      });
      const out = (data.messages?.matches || []).map((m) => ({
        ts: m.ts,
        channel_id: m.channel?.id,
        channel_name: m.channel?.name,
        user: m.user || m.username,
        text: m.text,
        permalink: m.permalink,
      }));
      console.log(JSON.stringify(out, null, 2));
      break;
    }

    case "dm": {
      if (!args.user) throw new Error("--user <USER_ID> is required");
      const data = await slackPostJson(token, "conversations.open", { users: args.user });
      console.log(JSON.stringify({ ok: true, channel: data.channel?.id }, null, 2));
      break;
    }

    case "send": {
      if (!args.channel || !args.text) throw new Error("--channel <ID> and --text <MESSAGE> are required");
      const payload = {
        channel: args.channel,
        text: args.text,
        as_user: true,
        unfurl_links: Boolean(args.unfurl),
        unfurl_media: Boolean(args.unfurl),
      };
      if (args.thread) payload.thread_ts = args.thread;
      const data = await slackPostJson(token, "chat.postMessage", payload);
      console.log(JSON.stringify({ ok: true, channel: data.channel, ts: data.ts }, null, 2));
      break;
    }

    case "edit": {
      if (!args.channel || !args.ts || !args.text) {
        throw new Error("--channel <ID>, --ts <TS>, and --text <MESSAGE> are required");
      }
      const data = await slackPostJson(token, "chat.update", {
        channel: args.channel,
        ts: args.ts,
        text: args.text,
        as_user: true,
      });
      console.log(JSON.stringify({ ok: true, channel: data.channel, ts: data.ts }, null, 2));
      break;
    }

    case "delete": {
      if (!args.channel || !args.ts) throw new Error("--channel <ID> and --ts <TS> are required");
      const data = await slackPostJson(token, "chat.delete", {
        channel: args.channel,
        ts: args.ts,
      });
      console.log(JSON.stringify({ ok: true, channel: data.channel, ts: data.ts }, null, 2));
      break;
    }

    case "react": {
      if (!args.channel || !args.ts || !args.emoji) {
        throw new Error("--channel <ID>, --ts <TS>, and --emoji <NAME> are required");
      }
      const name = String(args.emoji).replace(/^:+|:+$/g, "");
      const method = args.remove ? "reactions.remove" : "reactions.add";
      await slackPostJson(token, method, {
        channel: args.channel,
        timestamp: args.ts,
        name,
      });
      console.log(JSON.stringify({ ok: true, action: method, emoji: name }, null, 2));
      break;
    }

    case "upload": {
      if (!args.channel || !args.file) throw new Error("--channel <ID> and --file <PATH> are required");
      const filePath = path.resolve(args.file);
      if (!fs.existsSync(filePath)) {
        throw new Error(`File not found: ${filePath}`);
      }
      const bytes = fs.readFileSync(filePath);
      const filename = path.basename(filePath);

      // Step 1: Request external upload URL
      const uploadMeta = await slackPostForm(token, "files.getUploadURLExternal", {
        filename,
        length: bytes.length,
      });

      // Step 2: Upload raw bytes to Slack's presigned URL
      const uploadRes = await fetch(uploadMeta.upload_url, {
        method: "POST",
        headers: { "Content-Type": "application/octet-stream" },
        body: bytes,
      });
      if (!uploadRes.ok) {
        throw new Error(`File byte upload failed with HTTP ${uploadRes.status}`);
      }

      // Step 3: Complete upload and share to channel/thread
      const completeBody = {
        files: [{ id: uploadMeta.file_id, title: args.title || filename }],
        channel_id: args.channel,
      };
      if (args.comment) completeBody.initial_comment = args.comment;
      if (args.thread) completeBody.thread_ts = args.thread;

      const completeData = await slackPostJson(token, "files.completeUploadExternal", completeBody);
      console.log(JSON.stringify({ ok: true, files: completeData.files }, null, 2));
      break;
    }

    case "download": {
      if (!args["file-id"]) throw new Error("--file-id <FILE_ID> is required");
      const info = await slackGet(token, "files.info", { file: args["file-id"] });
      const file = info.file;
      const downloadUrl = file?.url_private_download || file?.url_private;
      if (!downloadUrl) throw new Error(`No download URL found for file ${args["file-id"]}`);

      const res = await fetch(downloadUrl, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(`Download failed with HTTP ${res.status}`);

      const buf = Buffer.from(await res.arrayBuffer());
      const defaultDir = path.resolve(__dirname, "..", "downloads");
      const outPath = args.out
        ? path.resolve(args.out)
        : path.join(defaultDir, `${file.id}_${file.name || "attachment"}`);
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, buf);
      console.log(
        JSON.stringify(
          { ok: true, id: file.id, name: file.name, mimetype: file.mimetype, size: buf.length, path: outPath },
          null,
          2
        )
      );
      break;
    }

    default:
      throw new Error(`Unknown command: ${cmd}. Run with --help for usage.`);
  }
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
