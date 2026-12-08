---
title: Can AI help with Hy-Tek Meet Manager?
seoTitle: Can AI help with Hy-Tek Meet Manager?
description: What AI chat can and can't do for Meet Manager entries, why it shouldn't write a .hy3 file by itself, and how SwimSync builds the real file.
date: 2026-12-08
updated: 2026-12-08
section: ai
faq:
  - q: Can ChatGPT make a hy3 file?
    a: On its own, it isn't a reliable way to make one. The file has to be exactly what Meet Manager expects, and nothing checks the AI's work. With SwimSync connected, the AI writes a plain lineup and SwimSync builds the file.
  - q: Can AI run Meet Manager for me?
    a: No. Meet Manager is software the host runs on their own computer. AI can prepare the entries file the host imports, and help you check it.
  - q: How does the host import a SwimSync file?
    a: With Import Entries in Meet Manager, the same way as any team's entries zip. Menu paths differ by version, so the host can follow Hy-Tek's guide for their version.
  - q: Is SwimSync free?
    a: Yes. It's free and open source (MIT), with no account.
related: [swim-meet-entries-with-ai, meet-manager-entries-without-team-manager, hy3-file]
---

AI chat can't run Hy-Tek Meet Manager for you, and on its own it isn't a reliable way to write the entries file Meet Manager imports. That file has to be exactly right, and a small slip can mean entries that don't import or land in the wrong event. What AI does well is the work around the file: turning a messy lineup into a clean list, checking entry limits and reading files you share. Connect a tool like SwimSync and the AI can hand off the file itself to code that writes it properly.

## What can't AI do with Meet Manager?

**It can't operate Meet Manager.** Meet Manager is software the host runs on their own computer. A chat AI can't click through its menus, import files or run the meet.

## Can ChatGPT or Claude make a .hy3 file by itself?

It can produce text that looks like one, but that isn't a reliable way to make an entries file. An entries file isn't a document you can eyeball. Meet Manager reads it exactly as written. Hy-Tek's import guide says the best way to get entries into the right events is to match on event numbers, and any entry it can't import shows up on an exception report. If an AI types the file freehand, nothing checks it before the host tries it. A file that looks fine in the chat can still fail at import or put swimmers in the wrong events.

## What is AI good at here?

Plenty of meet prep is the kind of work AI handles well, with you checking:

| Job | What AI can do |
|---|---|
| Messy lineups | Turn a photo of a handwritten sheet, a text thread or a spreadsheet into one clean list of who swims what. |
| Entry limits | Check each swimmer against the meet's limits, such as the high school rule of 4 events with at most 2 individual. |
| Reading files | Read a past meet file or the host's event list and tell you what's in it. |
| Quick changes | "Josie Baseline is out, Reese Quantile takes the 100 free" in one sentence instead of re-entering a lineup. |
| Questions | "What events are in a girls meet with diving, JV first?" |

The AI can make mistakes at any of these. Treat its output as a draft you check.

## How does SwimSync fill the gap?

SwimSync gives the AI tools that write the real file, so the AI never writes the file's columns.

1. **The AI writes a plain lineup.** One line per swimmer, entry and relay, in words, like `ENTRY: 5 | Baseline, Josie | 2:44.02`.
2. **SwimSync checks it.** Event limits, names not on your roster, relays short a swimmer, times that look wrong. A real problem stops the build and says what would fix it.
3. **SwimSync builds the zip.** The entries file is written by code, the same way every time.
4. **SwimSync reads it back.** It opens the finished zip and prints what's in it, event by event. That readback is the record you check, not what the AI said in the chat.

You get a link to a page with the zip and the readback. It works in Claude, where SwimSync is in the connector directory, and in ChatGPT, where you add it by URL. See [How to create swim meet entries with AI](/guides/swim-meet-entries-with-ai) for the steps.

## How does the host get it into Meet Manager?

The host imports your zip with **Import Entries**, the same as any team's entries zip. SwimSync files have been imported this way. Meet Manager's menus differ between versions, so the host should follow [Hy-Tek's Import Meet Entries guide](https://hytek.active.com/user_guides_html/swmm8/importmeetentries.htm) for their version.

SwimSync is new. The first time, ask the host to import your file into a copy of the meet, and check the result against your readback.

## Where does AI still need you?

Three things only you can get right:

- **Names.** A real name on the wrong swimmer passes every check. If the AI misreads "Mia" as "Max" and both are on your roster, no tool will notice. Give the AI your roster or last meet's file so it copies names exactly, then read the readback.
- **Seed times.** SwimSync can pull each swimmer's best time from past meet files you give it. It never makes up a relay seed: those come from you, or from a time the same four swam. Anything else goes in as NT.
- **The host's event numbers.** Your event numbers have to match the host's meet. Give the AI the host's event list, a past file of the meet, or for a high school meet, tell it girls or boys, diving or not, and JV first or varsity first. See [High school swim meet order of events](/guides/high-school-swim-meet-order-of-events).

## How SwimSync helps

SwimSync lets the AI do what it's good at, reading your lineup and asking the right questions, while code writes the file and a readback shows you exactly what's in it. It's free and open source (MIT), with no account. Files are kept encrypted for 24 hours, then deleted.

## Sources

- [Hy-Tek: Import Meet Entries (Meet Manager 8)](https://hytek.active.com/user_guides_html/swmm8/importmeetentries.htm)
