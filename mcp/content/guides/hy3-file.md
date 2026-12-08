---
title: What is a .hy3 file?
seoTitle: "What is a .hy3 file? Plus .cl2, .ev3 and .hyv"
description: A .hy3 file is the entries file Hy-Tek Meet Manager imports. What .hy3, .cl2, .ev3, .hyv and .sd3 files hold, who makes them, and how to read one.
date: 2026-12-08
updated: 2026-12-08
section: files
faq:
  - q: Can I open a .hy3 file in Excel?
    a: It's plain text in fixed-width lines, so it isn't laid out like a spreadsheet and is hard to read by hand. To see who's entered in what, have an AI read it with SwimSync, which prints it as a lineup.
  - q: Is .hy3 the same as SDIF?
    a: No. Hy-Tek's Meet Manager guide describes .sd3 as the file another vendor's product makes, checked for SDIF compliance on import. The .hy3 is Hy-Tek's own format.
  - q: Which file do I send the host, the zip or the .hy3?
    a: Send the whole zip. Meet Manager can import a zip directly, and the host picks the entries file inside it.
  - q: What is an .ev3 file?
    a: The host's event list for a meet, exported from Meet Manager so teams can enter it. It's the newer version of the .hyv file, with more meet details.
related: [meet-manager-entries-without-team-manager, send-entries-to-meet-host, meet-manager-import-entries]
---

A .hy3 file is the file Hy-Tek's swim software uses to pass meet entries from one program to another. When a coach exports entries from Team Manager or TM Lite, they get a zip holding a .hy3 and a .cl2, and the meet host imports it into Meet Manager. A .hy3 is plain text, but it isn't meant to be read or written by hand.

## What are the file types coaches see?

| Extension | What it holds | Who makes it | Who opens it |
|---|---|---|---|
| .hy3 | A team's meet entries: swimmers, events, seed times and relays | Team Manager or TM Lite, Hy-Tek's online meet entry system, or Meet Manager itself | Meet Manager imports it |
| .cl2 | The same entries, in a second format | Team Manager, in the same zip as the .hy3 | Hy-Tek says "most other products" read it |
| .ev3 | The host's event list: meet name, course, events, and details like qualifying times and the most entries per athlete | Meet Manager, when the host exports events for teams | Team Manager (version 4.0G and later) imports it |
| .hyv | The older version of the host's event list | Meet Manager, in the same zip as the .ev3 | Team Manager versions before 4.0G |
| .sd3 | Entries from another vendor's product | Other team software | Meet Manager, after checking it meets the SDIF standard |
| .zip | A package of the files above | Whichever program exported them | You email it. Meet Manager and Team Manager can import from it |

## What's in a coach's entries zip?

Hy-Tek's Team Manager guide says the exported zip "really contains two meet entry files - a CL2 file and a HY3 file." The .hy3 is the one Hy-Tek's meet software uses. The .cl2 is there for other meet software.

Send the whole zip to the host. Meet Manager can import a zip and lets the host choose the file inside.

## What's in a host's "Meet Events" zip?

When a host wants visiting teams to enter their meet, they can export the meet's events from Meet Manager. Hy-Tek's guide says Meet Manager "will always export the Meet Event file as a zipped file containing both the older HYV format and the newer EV3 format." The .ev3 carries more detail, such as the sanction number and the most entries allowed per athlete.

This file has no entries in it. It's the list of events, numbered the way the host numbered them. That's why it's the best thing to have before you build entries: your event numbers have to match the host's.

## How do I open a .hy3 file without Meet Manager?

A .hy3 is text, so a text editor will open it, but you'll see dense fixed-width lines rather than a readable lineup. Editing it by hand is easy to get wrong.

To see what's actually in it, have an AI read it with SwimSync:

1. Connect SwimSync to Claude or ChatGPT. See [Use SwimSync in Claude](/guides/claude).
2. Say "Read this meet file." If you're on a phone or the AI can't open the file, ask it for an upload link and upload the .zip or .hy3 there.
3. SwimSync prints the file as a lineup: each swimmer, the events they're in and their seed times, plus relays.

For example, part of a team's file might read back like this (shortened):

```
SWIMMER: Baseline, Josie | F | 11
ENTRY: 5 | Baseline, Josie | 2:44.02
RELAY: 1 | A | Baseline, Josie / Bootstrap, Naomi / Tensor, Ada / Vector, Mia | 2:20.33
```

SwimSync reads Meet Manager and Team Manager exports: a .hy3, or a zip with one inside. If a file holds more than one team, it shows the first and tells you which other teams are in it.

## What do I do with a Meet Events zip?

Give it to the AI with SwimSync connected. SwimSync recognizes it as the host's event list, with no entries in it. The AI then reads the events from the .ev3 inside, writes them out as the meet's event list, and shows you what it wrote. Check that list against the host's before you build entries.

## Can I change a .hy3 file?

Not by editing the file. Instead, ask the AI to read it with SwimSync, tell it the change in a sentence ("Josie Baseline is out, Reese Quantile takes the 100 free"), and SwimSync builds a new zip with a fresh readback. The swimmer details the file already carried are kept. See [How to change a meet entries file](/guides/edit-meet-entries-file).

## How SwimSync helps

SwimSync reads .hy3 files and zips from Meet Manager and Team Manager and prints them as a plain lineup, so you can see what's in a file without Meet Manager. It can merge past files into a roster with each swimmer's best times, and it builds new entries zips with a readback read from the finished file. It's free and open source (MIT), with no account. Uploaded and built files are kept encrypted for 24 hours, then deleted.

## Sources

- [Hy-Tek: Export Meet Entries (Team Manager 8)](https://hytek.active.com/User_Guides_HTML/SwTM8/HTML/exportmeetentries.htm)
- [Hy-Tek: Import Meet Entries (Meet Manager 8)](https://hytek.active.com/user_guides_html/swmm8/importmeetentries.htm)
- [Hy-Tek: Export Events for Team Manager (Meet Manager 6)](https://hytek.active.com/user_guides_html/swmm6/exporteventfortm.htm)
- [Hy-Tek: Import Meet Events (Team Manager 7)](https://hytek.active.com/User_Guides_HTML/SwTM7/HTML/importmeetevents.htm)
