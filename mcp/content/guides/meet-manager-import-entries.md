---
title: How to import entries into Meet Manager
seoTitle: How to import entries into Meet Manager
description: A meet host's checklist for importing a team's entries zip into Hy-Tek Meet Manager - match on event numbers, read the exception report, try a copy first.
date: 2026-12-08
updated: 2026-12-08
section: files
faq:
  - q: Should I use Import Entries or Merge Entries for a team's file?
    a: Import Entries. Hy-Tek's guides describe Merge Entries for combining entries for the same meet from two Meet Manager databases, not for a team's entries file.
  - q: Can I import the zip without unzipping it?
    a: Yes. Hy-Tek's guide says Meet Manager can pick zip files that hold entries, such as the zip a team emails you.
  - q: Why didn't some entries come in?
    a: Meet Manager shows an exception report listing the entries it couldn't import and why. Start by checking that the team's event numbers match your meet's.
  - q: A team sent an updated file. What do I do?
    a: Decide how you want teams to send changes, and tell them. Hy-Tek's guide describes a "Delete a team's entries before importing" option for when a team sends a second file with updated entries.
related: [send-entries-to-meet-host, hy3-file, edit-meet-entries-file, high-school-swim-meet-order-of-events]
---

To get a team's entries into your meet, use Meet Manager's **Import Entries** and pick the zip the team sent you. Check the box to match on event numbers, then read the exception report for anything that didn't come in. The first time you take a file from a new source, try it on a copy of the meet.

Menus differ between Meet Manager versions, so check [Hy-Tek's guide for your version](https://hytek.active.com/user_guides_html/swmm8/importmeetentries.htm) if what you see doesn't match the steps here.

## Before you import

- **Set up the meet and its events first.** Entries go into events that already exist in your meet.
- **Send teams your Meet Events file.** In Meet Manager it's **File → Export → Events for TM**. Hy-Tek's guide says that when teams import it into Team Manager, their event numbers will match yours exactly. A coach using SwimSync can give it to their AI, or the event list from your announcement.
- **Make a copy of the meet.** Import into a copy first, look at what came in, then import into the real one. It's the easiest way to undo a surprise.

## How do you import a team's entries?

The steps below follow Hy-Tek's guides. The exact menu names depend on your version.

1. In Meet Manager, open the meet.
2. Go to **File → Import → Entries**. (Hy-Tek's Meet Manager 8 guide writes it as "File / Entries"; versions differ.)
3. Pick the team's file. Meet Manager can pick a .zip directly, so there's no need to unzip what the team emailed.
4. In the options, check **Match on event numbers**.
5. Run the import, then read the exception report if one appears.
6. Look over the team's entries in the meet before you seed it.

## Which import options matter?

Hy-Tek's guide lists these options, among others:

| Option | What Hy-Tek's guide says it's for |
|---|---|
| Match on event numbers | The best way to make sure entries go into the right event. Without it, Meet Manager tries to match on distance, stroke, gender, age group and sometimes division. |
| Include entries with No Time (NT) | Whether entries with no seed time come in. |
| Delete a team's entries before importing | For when a team sends a second file with updated entries. |
| Import Relay entries only | Importing a second file only to update relay legs. |
| Update Times Only (No new Entries) | Updating seed times without adding entries. |

## What does the exception report mean?

If Meet Manager can't import an entry, Hy-Tek says it shows an exception report, which you can print, listing the entries that didn't come in and why.

When you see one, check the event numbers first. A team that built its file from a different numbering, for example with JV and varsity in a different order, can have entries that don't match your events. Send that team your Meet Events file or event list and ask for a new file.

## Import Entries or Merge Entries?

They do different jobs:

- **Import Entries** brings a team's entries file into your meet. This is the one for files teams send you.
- **Merge Entries** is described in Hy-Tek's support article for combining entries for the *same meet* from *two Meet Manager databases*. One database exports with **File → Export → Entries for Meet Manager Merge of same meet**, and the other imports with **File → Import → Merge Entries (MM to MM)**. Hy-Tek notes that the event setup in both databases must match exactly.

If a coach sends you an entries zip, use Import Entries.

## What if a team sends an updated file?

Decide how you want teams to send changes, and tell them before the meet: a new file, or a list of scratches and adds. If you take a new file, Hy-Tek's guide describes the **Delete a team's entries before importing** option for that case. Whatever you choose, try the new file on a copy of the meet first, and check that team's entries afterwards.

## Importing a file made with SwimSync

A SwimSync entries zip goes in the same way as any team's: use **Import Entries**, match on event numbers, and read the exception report. SwimSync files have been imported into Meet Manager this way.

A few things help:

- **Send the coach your event list.** SwimSync builds the file with the event numbers the coach gives it, or with the standard high school numbering if the coach has nothing from you. Your Meet Events file, announcement or heat sheet keeps them matched to yours.
- **Ask for the readback.** Every SwimSync build comes with a readback, read from the zip, that lists each entry by event number. It's a quick way to compare what the coach meant with what landed in your meet.
- **Try it on a copy.** SwimSync is new, so import into a copy of the meet the first time.

If entries land in the wrong events, the fix is on the coach's side: they give the AI your event list and rebuild the file.

## How SwimSync helps

Coaches without Team Manager can use SwimSync in Claude or ChatGPT to build the entries zip you import, for free. It checks swimmers against the meet's limits before the file is made, and it gives the coach a readback to check, so fewer problems reach you on meet day.

## Sources

- Hy-Tek Meet Manager 8, Import Meet Entries: https://hytek.active.com/user_guides_html/swmm8/importmeetentries.htm
- Hy-Tek support, Merge Entries for Same Meet from Two Databases: https://support.activenetwork.com/hytekswimming/articles/en_US/Article/Merge-Entries-for-Same-Meet-from-Two-Databases
- Hy-Tek Meet Manager 6, Export Events for Team Manager: https://hytek.active.com/user_guides_html/swmm6/exporteventfortm.htm
- Hy-Tek's TM Lite instructions, as published by the LHSAA: https://www.lhsaa.org/siteuploads/editorimg/file/Swimming/Hytek_Instructions_revised2.pdf
