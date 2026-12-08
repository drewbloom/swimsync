---
title: How to create swim meet entries with AI
seoTitle: How to create swim meet entries with AI
description: Connect SwimSync to Claude or ChatGPT, give it your lineup, and get a Meet Manager entries zip plus a readback to check before you send it to the host.
date: 2026-12-08
updated: 2026-12-08
section: ai
faq:
  - q: Is it free?
    a: SwimSync is free and open source, with no account. You need an AI app that can use connectors, and that app's plans are set by its maker.
  - q: Do I need Team Manager?
    a: No. SwimSync builds the entries zip itself. You send it to the meet host, who imports it into Meet Manager.
  - q: Which AI can I use?
    a: Claude, where SwimSync is in the connector directory or can be added by URL, or ChatGPT, where you add it by URL. Any app that connects to remote MCP servers can use https://swimsync.me/mcp.
  - q: What if the AI makes a mistake?
    a: It can. That's why every file comes with a readback read from the zip itself. Check it against your notes, and try a new file on a copy of the meet first.
related: [claude, ai-for-hytek-meet-manager, lineup-photo-to-entries]
---

To create swim meet entries with AI, connect SwimSync to Claude or ChatGPT, then give the AI your lineup however you have it: typed, a spreadsheet, a photo of your notes, or last meet's file. The AI asks for anything the file still needs, SwimSync checks the lineup and builds the entries zip, and you get a readback of what's in the file to check. Then you send the zip to the meet host, who imports it into Hy-Tek Meet Manager.

## Step 1: Connect SwimSync to your AI

You do this once.

| AI app | How to add SwimSync |
|---|---|
| Claude | Find SwimSync in Claude's [connector directory](https://claude.ai/plugins/id/plugin_01VXoJE9wm4Kxp3fuJ5VsU3K) and select Connect. Or add `https://swimsync.me/mcp` as a custom connector. Steps: [Use SwimSync in Claude](/guides/claude). |
| ChatGPT | Add it yourself as a custom MCP server, using `https://swimsync.me/mcp`. Not every ChatGPT plan allows this, and OpenAI moves the menu often, so follow [OpenAI's guide](https://developers.openai.com/api/docs/guides/developer-mode). See [Use SwimSync in ChatGPT](/guides/chatgpt). |
| Other apps | Any app that connects to remote MCP servers can use `https://swimsync.me/mcp`. |

There's no account and no sign-in on SwimSync's side.

## Step 2: Have these ready

You don't need all of them. Bring what you have.

- **Your lineup.** Who swims what, in any form. Type it, paste it, attach a spreadsheet, or send a photo of a handwritten sheet.
- **Your roster, or last meet's file.** A past meet file (the .zip or .hy3 from Meet Manager or Team Manager) gives the AI exact name spellings and each swimmer's best times for seeds.
- **The host's event list.** A Meet Events zip, a meet announcement or a heat sheet. Your event numbers have to match the host's meet.
- **The meet basics.** The meet's name and date, yards or meters, and your team code.

For a high school dual or invitational with nothing from the host yet, SwimSync has the standard high school order of events built in. The AI will ask whether it's girls, boys or both, whether there's diving, and whether JV or varsity goes first, because each one changes the event numbers. See [High school swim meet order of events](/guides/high-school-swim-meet-order-of-events).

## Step 3: Ask in your own words

Open a chat and say what you need. For example:

- "Entries for Tuesday's dual at Lincoln, girls, here's my lineup."
- "I'll upload last week's meet file. Make me a roster with everyone's best times."
- "Here's last week's file. Josie Baseline is out sick, Reese Quantile takes the 100 free."

If you have a meet file on your phone, the AI can give you an upload link for it.

The AI asks for what the file needs in one short message: anything it can't read, the meet details it's missing, and how the meet is numbered. Answer once and it carries on.

## Step 4: Check the readback

When the lineup passes SwimSync's checks, the AI gives you a link to a page with the entries zip and a readback, event by event:

```
Event 24 Girls 400 Yard Freestyle Relay Varsity
    A  3:52.61  1) Quantile, Reese 11  2) Bootstrap, Naomi 11  3) Histogram, Lily 10  4) Median, Layla 10
```

## Why does the readback matter?

The readback is read from the finished zip, not from the chat. So it's the sure record of what's in the file, even if the AI wrote the lineup out differently in the conversation.

AI can misread a handwritten name, mix up two swimmers or drop an event. SwimSync can catch a lot, but it can't catch a real name on the wrong swimmer. That passes every check. Only you know the lineup you meant. Read the readback against your notes before you send anything.

## What does SwimSync check?

| Check | What happens |
|---|---|
| Over the event limit | High school limits by default: 4 events, at most 2 individual, with diving counted as individual and exhibition swims counted. SwimSync stops, names the swimmer and every event they're in, and says what would fix it. |
| Going over on purpose | Tell the AI. It records your approval, and the swimmer stays flagged at the top of the readback. |
| A name not on your roster | It stops and asks. |
| A relay short a swimmer | It stops and asks. |
| A time that looks wrong | A warning, such as a 50 free time that's far too fast. It doesn't stop the build, and it shows at the top of the readback. |

Other meets use the limits the meet sets. See [High school swimming event limits](/guides/high-school-swimming-event-limits).

## Step 5: Send the zip to the host

Download the zip from the link page and email it to the meet host, or import it yourself if you're hosting. Download links last 24 hours, so save the zip somewhere you'll find it. SwimSync is new, so the first time, ask the host to try it on a copy of the meet. See [How to send your team's entries to a Meet Manager host](/guides/send-entries-to-meet-host).

## How SwimSync helps

SwimSync is the part of this that writes the file. The AI turns your lineup into plain lines, one per swimmer, entry and relay. SwimSync checks them and builds the zip, so the AI never writes the file's columns. It's free, open source (MIT) and needs no account. Files you build or upload are kept encrypted for 24 hours, then deleted, and requests aren't logged.

## Sources

- [Claude: Get started with connectors](https://claude.com/docs/connectors/getting-started)
- [OpenAI: ChatGPT developer mode](https://developers.openai.com/api/docs/guides/developer-mode)
