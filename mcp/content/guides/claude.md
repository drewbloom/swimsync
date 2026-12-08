---
title: Use SwimSync in Claude
seoTitle: Swim meet entries in Claude with SwimSync
description: Add SwimSync to Claude from the connector directory or by URL, then ask Claude to build your Meet Manager entries file from a lineup, roster or photo.
date: 2026-12-08
updated: 2026-12-08
section: setup
faq:
  - q: Is SwimSync free to use in Claude?
    a: SwimSync is free and open source, with no account. Claude's Free plan can add one custom connector, and Claude's own plans and limits are set by Anthropic.
  - q: Does SwimSync keep my roster?
    a: Your chat is between you and Anthropic, under your Claude account. SwimSync keeps only the files you build or upload, encrypted, for 24 hours, then deletes them. It doesn't log what Claude sends it.
  - q: Can I use it on my phone?
    a: Yes. Once SwimSync is connected to your account, Claude's docs say connectors work in conversations on the web, the desktop app and the mobile app.
  - q: Do I need Meet Manager or Team Manager?
    a: No. SwimSync builds the entries zip. The meet host imports it into Meet Manager.
related: [swim-meet-entries-with-ai, high-school-swim-meet-order-of-events, lineup-photo-to-entries]
---

To use SwimSync in Claude, find SwimSync in Claude's connector directory and select Connect, or add `https://swimsync.me/mcp` as a custom connector. There's no account and no sign-in. Then open a chat, give Claude your lineup, and it builds the entries zip you import into Hy-Tek Meet Manager, with a readback to check.

## How do I add SwimSync from Claude's directory?

SwimSync is listed in Claude's connector directory as a community connector. This is the quickest route.

1. Open the [SwimSync listing in Claude's directory](https://claude.ai/plugins/id/plugin_01VXoJE9wm4Kxp3fuJ5VsU3K). You may need to sign in to Claude first.
2. Or browse to it yourself: on claude.ai or in the desktop app, open **Customize → Connectors** (some versions say **Settings → Connectors**, and the desktop sidebar may say **Plugins**). Search for SwimSync.
3. Select **Connect to Claude** or **Add**, whichever the page shows.

SwimSync has no sign-in, so it connects as soon as you select the button. Claude's menus change from time to time. If yours look different, follow [Claude's guide to connecting from the directory](https://claude.com/docs/connectors/getting-started).

Directory entries carry a Verified mark or a Community tag. Claude's docs say a Community connector was built by a third-party developer and screened, but not reviewed in depth. SwimSync's code is open source on [GitHub](https://github.com/drewbloom/swimsync) if you want to see what it runs.

## How do I add it as a custom connector instead?

If you'd rather add it by URL:

1. Open **Customize → Connectors** (or **Settings → Connectors**).
2. Select **Add**, then **Add custom connector**.
3. Name it SwimSync and paste `https://swimsync.me/mcp`.
4. Select **Add**. Choose no sign-in if the dialog asks.

Claude's docs say custom connectors work on every plan, and the Free plan can add one custom connector. See [Claude's guide to adding a connector by URL](https://claude.com/docs/connectors/custom/add-unlisted).

## What about Team and Enterprise plans?

On Team and Enterprise plans, an Owner adds connectors for the organization, and members then connect from their own connector list. On a Team plan, a member who can't add connectors sees a **Request** button on directory entries, which sends a request to the Owners. Point your athletic department's Claude Owner at the SwimSync listing if you're on a school plan.

## How do I use it in a chat?

In a new chat, select **+** in the message box and make sure SwimSync is turned on under **Connectors** (or **Plugins**). Then say what you need in your own words. For example:

- "Here's my lineup for Saturday's dual meet. Build the entries file for Meet Manager." Paste it, attach a spreadsheet, or send a photo of your notes.
- "I'll upload last week's meet file. Make me a roster with everyone's best times."
- "What events are in a high school girls meet with diving, JV first?"

Claude may ask your permission before it uses SwimSync's tool. Select **Allow once**, or **Always allow** to skip the prompt next time.

Claude then asks for anything the file needs that you haven't given it: the meet's name and date, the course, your team code, and how the meet is numbered (girls or boys, diving or not, JV first or varsity first). If you have the host's event list or a past file of the meet, give it that instead, because event numbers have to match the host's meet.

## What do I get back?

Claude gives you a link to a page on swimsync.me with two things:

- **The entries zip**, for example `Meet Entries-Lincoln Dual-12Dec2026-001.zip`.
- **A readback** of what's in the zip, event by event, read from the zip itself.

The readback looks like this:

```
Event 8 Girls 50 Yard Freestyle Varsity
    Residual, Quinn   11     25.02
    Percentile, Mia   10     25.20
```

Check it against your notes before you send the file. The AI can make mistakes, and the tool can tell a file is valid but only you can tell it's right. Then send the zip to the meet host, or import it yourself if you're hosting. The first time, try it on a copy of the meet.

## What if something goes wrong?

| Problem | What to do |
|---|---|
| The link expired | Download and upload links work for 24 hours. Ask Claude to build the file again, or for a new upload link. |
| Entries landed in the wrong events | The event numbers have to match the host's meet. Give Claude the host's event list or meet file and ask it to rebuild. |
| Claude can't open your meet file | Ask it for an upload link and upload the .zip or .hy3 there. SwimSync reads Meet Manager and Team Manager exports. |
| A swimmer is over the event limit | SwimSync stops and names the swimmer and every event they're in. Fix the lineup, or tell Claude the extra event is intended and the swimmer stays flagged in the readback. |

## How SwimSync helps

SwimSync gives Claude tools that check your lineup and write the real entries file, so Claude never writes the file's columns itself. It stops and asks when a swimmer is over the event limit, a name isn't on your roster or a relay is short a swimmer, and it prints a readback from the finished zip. It's free, open source (MIT) and needs no account.

## Sources

- [Claude: Connectors directory](https://claude.com/docs/connectors/directory)
- [Claude: Get started with connectors](https://claude.com/docs/connectors/getting-started)
- [Claude: Add a connector that isn't in the directory](https://claude.com/docs/connectors/custom/add-unlisted)
- [Claude: Connector verification](https://claude.com/docs/connectors/verification)
- [Claude Help Center: custom connectors](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp)
