---
title: "How to change a meet entries file: scratches, swaps and late adds"
seoTitle: "Change a meet entries file: scratches and swaps"
description: Scratch, swap or add a swimmer in a Meet Manager entries file without retyping it. Say the change in one sentence and get a new file you can check.
date: 2026-12-08
updated: 2026-12-08
section: entries
faq:
  - q: Can I edit a .hy3 file in a text editor?
    a: It's not a good idea. The file has fixed columns and checksums, so a hand edit can leave a file Meet Manager won't read. Make the change in your entries tool, or with SwimSync, and build a new file.
  - q: What if I only have the zip, not the link SwimSync gave me?
    a: That's fine. Give the AI the zip, or ask it for an upload link if it can't open the file, for example on a phone. SwimSync reads entries files exported from Meet Manager and Team Manager.
  - q: Will the host's Meet Manager replace my old entries?
    a: Ask your host how they want changes. Tell them clearly that the new file replaces the old one, and send it before their deadline.
  - q: Does the change get checked again?
    a: Yes. SwimSync checks the whole lineup against the meet's limits every time it builds, so a swap that puts a swimmer over the limit stops the build and says what would fix it.
related: [send-entries-to-meet-host, hy3-file, meet-manager-import-entries, high-school-swimming-event-limits]
---

To change a meet entries file with SwimSync, give your AI the file (or the link SwimSync built it at) and say the change in one sentence, like "Sam's out sick, Alex takes the 100 free." The AI reads the file back into a lineup, makes the change, and builds a new zip. You get a new readback to check, and the meet's limits are checked again.

Then send the new file to the host, and ask them how they want changes.

## What changes can you make?

Anything you'd change on paper. A few common ones:

| Change | What you might say |
|---|---|
| Scratch | "Scratch Josie Baseline from the 200 IM." |
| Swap | "Reese Quantile takes Josie's spot in the 100 back." |
| Late add | "Add Mia Percentile, grade 10, to the 50 free with 27.80." |
| Relay change | "Swap Lily Histogram in for Naomi on the A 200 free relay, same order otherwise." |
| New seed time | "Josie's 100 free seed is now 58.41." |

You can make several changes in one message. Say them plainly, and the AI asks about anything it can't tell, like which relay you mean.

## How does it work?

The AI doesn't edit the file itself. Instead:

1. **It reads the file.** SwimSync's `read` turns the entries file back into a plain lineup: the meet, your team, each swimmer and every entry and relay.
2. **It changes the lineup.** Only what you asked for.
3. **It builds a new file.** SwimSync checks the lineup again, and if it passes, builds a new zip and a readback read from that zip.

You get a new link page with the new zip and its readback. Download and upload links work for 24 hours, so if the old link has expired, use the zip you downloaded instead.

## What stays the same?

Everything you didn't ask to change. That matters more than it sounds. An entries file carries details you never see in a lineup sheet, like each swimmer's id and birth date. When SwimSync reads a file, it prints those along with the names. Its instructions tell the AI to keep everything `read` printed unless you asked to change it, so your swimmers come out the other side matching the file you started from.

A swimmer you add who wasn't in the file goes in as a new swimmer. If you have a roster or an older meet file with them in it, give it to the AI so their name and details match.

## Why not just edit the .hy3 by hand?

A .hy3 is a text file, so it's tempting to open it and change a name. But the file has fixed columns and checksums, and a small slip can leave a file that won't import. SwimSync writes those columns itself, so the AI never touches them. If you use Team Manager or TM Lite, make the change there and export again.

## What gets checked again?

The whole lineup, every time it builds. A change can cause a new problem somewhere else, so SwimSync checks again:

- **Event limits.** A swap can push a swimmer over. In a high school meet, SwimSync stops on a swimmer in more than four events or more than two individual events, names every event they're in, and says what would fix it. If you mean for a swimmer to go over, say so: the AI records your approval and the swimmer stays flagged at the top of the readback.
- **Names.** It asks when a name isn't on your roster.
- **Relays.** It stops when a relay is short a swimmer.
- **Times.** It warns when a seed time looks too fast for the event.

## How do you send the change to the host?

Email the new zip, and say in the email what changed and that this file replaces the one you sent before. Ask your host how they want changes. Deadlines and late changes are the host's call. See [how to send your entries to a meet host](/guides/send-entries-to-meet-host).

Before you send it, read the new readback against your notes. It's read from the new zip, so it's the sure record of what's in it.

## Where do you get the file to change?

Any of these works:

- **The link SwimSync gave you**, if it's less than 24 hours old.
- **The zip you downloaded** or exported from Team Manager.
- **A file from the host**, such as a Meet Manager export of your team's entries.

If the AI can't open a file you have, for example because you're on a phone, ask it for an upload link and upload the .zip or .hy3 there.

## How SwimSync helps

SwimSync turns "Sam's out sick, Alex takes the 100 free" into a new entries file, from wherever you are. It reads the old file, keeps the details it carries, checks the changed lineup against the meet's limits, and gives you a readback read from the new zip. The AI can make mistakes, so check that readback before you send it.
