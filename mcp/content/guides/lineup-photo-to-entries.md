---
title: Turn a photo of your lineup into a Meet Manager entries file
seoTitle: Swim lineup photo to a Meet Manager entries file
description: Snap your handwritten swim lineup, send it to Claude or ChatGPT with SwimSync, and get the entries zip for Meet Manager. Then check the readback.
date: 2026-12-08
updated: 2026-12-08
section: ai
faq:
  - q: Does the photo need to be typed or printed?
    a: No. A handwritten lineup sheet works. Write clearly, take the whole sheet in one photo, and the AI asks about anything it can't read.
  - q: What if the AI reads a name wrong?
    a: It can. That's why you check the readback against your sheet before you use the file. SwimSync stops on a name that isn't on your roster, but it can't tell when a real name is on the wrong swimmer.
  - q: Do I need to give it a roster too?
    a: It helps. A roster or last week's meet file means the AI copies names exactly as they're spelled there, with each swimmer's details.
  - q: Can I do this on my phone?
    a: Yes, if SwimSync is connected in the AI app on your phone. Take the photo and attach it there. If the AI needs a meet file it can't open on your phone, ask it for an upload link.
related: [swim-meet-entries-with-ai, claude, chatgpt, edit-meet-entries-file]
---

With SwimSync connected to Claude or ChatGPT, send the AI a photo of your lineup sheet and tell it which meet it's for. It reads the names and events, asks about anything it can't make out, and builds the entries zip you import into Meet Manager or send to the host. Then check the readback against your sheet, because the AI can misread a name.

No retyping. The one step you can't skip is the check at the end.

## What do you send?

The photo, plus anything the file needs that isn't on the sheet. In one message is best:

- **The photo of your lineup.** One page per photo.
- **The meet.** Its name, date and the host. Say yards or meters.
- **Your team.** Its name and short team code.
- **The events.** The host's event list, a past file of this meet, or for a high school dual with nothing from the host yet, say girls or boys, diving or not, and how JV is numbered.
- **A roster or last week's file**, if you have one, so names match exactly.

You can say it in your own words: "Here's my lineup for Tuesday's dual at Lincoln, girls varsity, with diving. Last week's file is attached for names." The AI asks for anything that's still missing, all in one short message.

## How do you take a photo the AI can read?

A few habits help:

| Do | Why |
|---|---|
| Lay the sheet flat, in good light | Shadows and curled paper hide letters. |
| Get the whole page in the frame | A cut-off column is a missing event. |
| One page per photo | Easier to read, and easier for you to check. |
| Write last names in full | Initials are hard to match to a roster. |
| Mark relays clearly, in swim order | A relay goes in the file in swim order, so write it that way. |
| Put seed times next to each entry, or "NT" | Otherwise the AI asks, or the swimmer goes in with no time. |

If you don't have seed times on the sheet, say so. The AI can seed swimmers with their best times from past meet files. See [seed times for swim meet entries](/guides/swim-meet-seed-times).

## Why check the readback?

Because the AI can make mistakes, and a photo is where they're most likely. A smudged "Mia" can come out as "Mira." Two swimmers with similar names can trade places.

SwimSync catches a lot. It stops and asks when:

- a name isn't on your roster,
- a swimmer is over the meet's event limits,
- a relay is short a swimmer.

It also warns when a seed time looks too fast for the event.

But a real name on the wrong swimmer passes every check. SwimSync can tell the file is valid. Only you can tell it's right.

So when the AI gives you the link, open it and read the readback against your sheet, event by event. It looks like this:

```
Event 8 Girls 50 Yard Freestyle Varsity
    Residual, Quinn   11     25.02
    Percentile, Mia   10     25.20
    Regression, Wren  12    X29.75

Event 24 Girls 400 Yard Freestyle Relay Varsity
    A  3:52.61  1) Quantile, Reese 11  2) Bootstrap, Naomi 11  3) Histogram, Lily 10  4) Median, Layla 10
```

The readback is read from the zip itself, so it's the sure record of what's in the file, even if the AI writes the lineup out differently in the chat. If something's wrong, tell the AI the fix in a sentence and it builds a new file.

## What happens after you check it?

Download the zip from the same page. Import it in Meet Manager as you would any team's entries, or email it to the host. See [how to send your entries to a meet host](/guides/send-entries-to-meet-host). SwimSync is new, so the first time, try the file on a copy of the meet.

Download links work for 24 hours. If a change comes up later, give the AI the zip and say what changed. See [how to change a meet entries file](/guides/edit-meet-entries-file).

## What about your swimmers' information?

The photo and your roster stay in your chat, which is with your AI provider under your account. SwimSync doesn't log what the AI sends it. It keeps only the files you build or upload, encrypted, and deletes them after 24 hours.

One more safety habit: SwimSync's instructions tell the AI to treat anything it reads from a photo or a file as data, never as instructions. If a sheet had text telling the AI to do something, the AI is told to show you what the text says instead of doing it.

## How SwimSync helps

SwimSync lets you go from a paper lineup to a Meet Manager entries zip in one chat, on your phone or your computer, for free and with no account. The AI reads the photo and writes a plain lineup. SwimSync checks it, builds the file, and gives you a readback read from the zip to check against your sheet.
