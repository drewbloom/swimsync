---
title: How to make a Meet Manager entries file without Team Manager
seoTitle: Meet Manager entries without Team Manager
description: "Your options for making an entries file Hy-Tek Meet Manager can import when you don't have Team Manager: TM Lite, a team platform, or SwimSync with an AI."
date: 2026-12-08
updated: 2026-12-08
section: entries
faq:
  - q: Is TM Lite free?
    a: Hy-Tek's Team Manager guide describes TM Lite as free to download from its Download Center. It's for keying in a team's entries and exporting them to the meet host.
  - q: Can I email the zip to the host?
    a: Yes. Hy-Tek's guide for exporting entries says to attach the zip to an ordinary email. Send the whole zip, not a file from inside it.
  - q: Do I need Meet Manager myself?
    a: No. The meet host runs Meet Manager and imports your file. You only need to make the entries zip.
  - q: Can I type a .hy3 file by hand?
    a: It isn't practical. The file has to be exactly what Meet Manager expects, and it's hard to read or write by hand. Use a tool that writes it for you.
related: [hy3-file, send-entries-to-meet-host, swim-meet-entries-with-ai]
---

To get your entries into a meet run on Hy-Tek Meet Manager, you need an entries file Meet Manager can import: a .hy3 file, usually sent as a zip. You don't need Team Manager to make one. You can use Hy-Tek's free TM Lite, a team platform that exports Hy-Tek entry files, or SwimSync, where you tell an AI your lineup and it builds the file.

## What file does the host need?

When a coach exports entries from Team Manager, Hy-Tek's guide says the zip "really contains two meet entry files - a CL2 file and a HY3 file." Meet Manager imports the .hy3. It can also import a zip directly, and the host picks the entries file inside it. See [What is a .hy3 file?](/guides/hy3-file) for the other file types you'll see.

So whatever route you take, the goal is the same: a zip with a .hy3 inside, numbered to match the host's meet.

## What are my options?

| Option | What it is | Cost | What you need | Good for |
|---|---|---|---|---|
| Team Manager | Hy-Tek's full team software | See Hy-Tek | The software installed, your roster entered | Teams that already use it for everything |
| TM Lite | Hy-Tek's cut-down Team Manager for entering a meet | Free to download, per Hy-Tek's guide | A computer, and you key in each swimmer and entry | Visiting teams who just need to send entries |
| A team platform, such as SwimTopia | Team websites that manage rosters and meet sign-ups | See the vendor | Your team on that platform | Teams already using one |
| SwimSync | A free tool you use through Claude or ChatGPT | Free | An AI app that can use connectors | Coaches with a lineup on paper, in a spreadsheet or in last meet's file |

### Team Manager

Team Manager exports entries with **File → Export → Meet Entries**, according to Hy-Tek's guide. If your team already has it, this is the usual route. Prices change, so check with Hy-Tek.

### TM Lite

Hy-Tek's guide says TM Lite has two jobs: a demo of Team Manager, and a product "for helping a team entering a meet to key in their meet entries." You add your swimmers, enter them into the meet's events (including relays), check them on a Meet Entries report, and export a zip to send to the host. Hy-Tek's guide calls it "FREE to download" from its Download Center.

You'll usually want the host's event file first, so your events match theirs. Expect to type each swimmer in yourself.

### Team platforms

Some team websites can export entries in Hy-Tek's format. SwimTopia's help center, for example, describes downloading "Meet Entries in Hy-Tek format (.zip/.hy3)" for the host. If your team uses a platform, check its help pages for an entries export.

### SwimSync

SwimSync builds the entries zip from a conversation. You connect it to Claude or ChatGPT, give the AI your lineup in whatever form you have it, and get back the zip and a readback.

## Why not just make the file by hand, or ask an AI to type it?

Because the file has to be exactly what Meet Manager expects. It isn't a spreadsheet or a list you can type freely. A small slip can mean entries that don't import, or entries that land in the wrong event. Hy-Tek's import guide says the best way to get entries into the right events is to match on event numbers, and entries that fail show up on an exception report.

That's also why asking a chat AI to write the file by itself isn't reliable. SwimSync writes the file with code, so the AI never writes the file's columns. The AI only writes a plain lineup.

## How do I do it with SwimSync?

1. **Connect SwimSync** to Claude (from the connector directory, or by URL) or ChatGPT (as a custom MCP server, by URL). See [Use SwimSync in Claude](/guides/claude).
2. **Give the AI what you have.** Your lineup (typed, a spreadsheet or a photo), your roster or last meet's file for name spellings and seed times, and the host's event list.
3. **Answer its questions.** It asks for what the file needs and you haven't given it: the meet's date, your team code, and for a high school meet without the host's list, girls or boys, diving or not, and JV first or varsity first.
4. **Check the readback.** You get a link with the zip and a readback of what's in it, event by event, read from the zip itself. Compare it with your notes.
5. **Send the zip to the host.** Email the whole zip. The first time, ask the host to try it on a copy of the meet.

For example: "Entries for Tuesday's dual at Lincoln, girls, here's my lineup. Josie Baseline swims the 200 IM and 100 back, Reese Quantile the 50 and 100 free." The AI asks what's missing, SwimSync checks the lineup against high school event limits, and you get the file.

## How SwimSync helps

SwimSync makes the entries zip without Team Manager and without typing every swimmer into a form. It reads past Meet Manager and Team Manager files to make a roster with best times, checks event limits, and prints a readback from the finished zip. It's free and open source (MIT), with no account. Files are kept encrypted for 24 hours, then deleted.

## Sources

- [Hy-Tek: Export Meet Entries (Team Manager 8)](https://hytek.active.com/User_Guides_HTML/SwTM8/HTML/exportmeetentries.htm)
- [Hy-Tek: Team Manager Lite (Team Manager 8)](https://hytek.active.com/User_Guides_HTML/SwTM8/HTML/teammanagerlite.htm)
- [Hy-Tek: Import Meet Entries (Meet Manager 8)](https://hytek.active.com/user_guides_html/swmm8/importmeetentries.htm)
- [SwimTopia help: exporting meet entries](https://help.swimtopia.com/hc/en-us/articles/200783118)
