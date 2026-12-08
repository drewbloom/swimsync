---
title: Use SwimSync in ChatGPT
seoTitle: Use SwimSync in ChatGPT for swim meet entries
description: Add SwimSync to ChatGPT yourself with https://swimsync.me/mcp, then ask for your swim meet entries file. Free, no account, no sign-in.
date: 2026-12-08
updated: 2026-12-08
section: setup
faq:
  - q: Is SwimSync in the ChatGPT app directory?
    a: Not yet. We plan to list it there. Until then, add SwimSync yourself by URL with https://swimsync.me/mcp.
  - q: Which ChatGPT plans can add SwimSync?
    a: It depends on your plan and workspace, and OpenAI changes this often. Check OpenAI's current guide for adding a custom MCP server before you start.
  - q: Do I need a SwimSync account?
    a: No. SwimSync is free, with no account and no sign-in, so choose no authentication when ChatGPT asks.
  - q: Does SwimSync keep my roster?
    a: Your chat is with OpenAI under your account. SwimSync doesn't log what the AI sends it, and keeps only the files you build or upload, encrypted, for 24 hours.
related: [claude, swim-meet-entries-with-ai, lineup-photo-to-entries, send-entries-to-meet-host]
---

You can use SwimSync in ChatGPT today by adding it yourself as a custom MCP server, with the URL `https://swimsync.me/mcp`. There's no account and no sign-in. Once it's added, tell ChatGPT what you need for your meet and you get back a link to your entries zip with a readback of what's in it.

ChatGPT's app directory doesn't list SwimSync yet. We plan to add it there. Until then, adding it by URL is the way in.

## What do you need before you start?

- **ChatGPT on the web.** OpenAI's help article says custom MCP servers are connected on the web, not in the mobile app.
- **A plan that allows it.** Plans vary, and OpenAI changes which ones can add custom servers. OpenAI's help article currently names Business and Enterprise/Edu workspaces. Check [OpenAI's developer-mode guide](https://developers.openai.com/api/docs/guides/developer-mode) and [help article](https://help.openai.com/en/articles/12584461-developer-mode-and-mcp-apps-in-chatgpt) for your plan.
- **Your workspace's permission, if you're on one.** On Business, OpenAI says only admins and owners can add custom servers for the workspace. On Enterprise and Edu, admins can grant that permission to members. If you don't see the option, ask your admin.

## How do I add SwimSync to ChatGPT?

ChatGPT's menus change often, so follow [OpenAI's guide](https://developers.openai.com/api/docs/guides/developer-mode) if what you see differs. At the time of writing, OpenAI's steps are:

1. Go to **Plugins** in ChatGPT.
2. Select the plus button, then **Add custom MCP server**.
3. Name it **SwimSync**. Under **Connection**, paste `https://swimsync.me/mcp` as the server URL.
4. For authentication, choose **No authentication**. SwimSync has no sign-in.
5. Read the risk warning and continue, then select **Create as a plugin**.
6. Install the plugin so you can use it in a chat.

Some accounts still show the older route: **Settings → Apps**, turn on developer mode if your plan asks for it, then **Create** an app with the URL. Whichever menu you see, the URL is the same: `https://swimsync.me/mcp`.

OpenAI warns that you should only connect servers you trust. SwimSync is free and open source (MIT), so you can read exactly what the server does on [GitHub](https://github.com/drewbloom/swimsync).

## How do I ask for my entries?

Open a new chat. OpenAI's guide says you can type `@` in the prompt box and pick your installed plugin, which points ChatGPT at SwimSync. Then say what you need in your own words, with whatever you have for the meet:

- "Here's my lineup for Saturday's dual meet. Build the entries file for Meet Manager." Paste it, attach a spreadsheet, or send a photo of your notes.
- "I'll upload last week's meet file. Make me a roster with everyone's best times."
- "What events are in a high school girls meet with diving, JV first?"

The AI asks for anything the file needs that you haven't given it, like the meet's date, your team code or the host's event numbers. If you have a past meet file it can't open, ask it for an upload link and upload the .zip or .hy3 there.

## What do you get back?

A link to a page with two things:

1. **The entries zip**, to import into Meet Manager or send to the meet's host.
2. **A readback**: your lineup, event by event, read from the zip itself.

Check the readback against your notes before you use the file. It's the sure record of what's in the zip, even if ChatGPT writes the lineup out differently in the chat. The AI can make mistakes, and SwimSync can tell a file is valid but not that it's right. The first time, try the file on a copy of your meet. For the next step, see [how to send your entries to a meet host](/guides/send-entries-to-meet-host).

## If something goes wrong

| What you see | What to do |
|---|---|
| You can't find the option to add a server | Your plan or workspace may not allow it. Check OpenAI's guide, or ask your workspace admin. |
| ChatGPT answers without using SwimSync | Pick the plugin with `@`, or say "use SwimSync" in your message. |
| The link has expired | Download and upload links work for 24 hours. Ask the AI to build the file again, or for a new upload link. |
| Entries land in the wrong events | Event numbers have to match the host's meet. Give the AI the host's event list or meet file and ask it to rebuild. |
| The AI can't open your file | Ask for an upload link and upload the .zip or .hy3 there. |

## Is my swimmers' information safe?

Your roster stays in your chat, which is with OpenAI under your account. SwimSync doesn't log what the AI sends it. It keeps only the files you build or upload, so you can download or read them, and deletes them after 24 hours. Each file is encrypted with a key that's only in its link.

## How SwimSync helps

SwimSync gives ChatGPT a tool that builds the entries file Meet Manager imports, so the AI writes a plain lineup and never the file's columns. It checks each swimmer against the meet's event limits, stops on a swimmer who's over, and hands you a readback read from the finished zip. Prefer Claude? See [Use SwimSync in Claude](/guides/claude).

## Sources

- OpenAI, Add custom MCP server (developer mode): https://developers.openai.com/api/docs/guides/developer-mode
- OpenAI Help Center, Connecting custom MCP servers in ChatGPT: https://help.openai.com/en/articles/12584461-developer-mode-and-mcp-apps-in-chatgpt
