---
title: Club, Masters and summer league meet entries
seoTitle: Club and summer league swim meet entries
description: Club, Masters and summer league meets set their own events and limits. How to build a Meet Manager entries file from the host's event list.
date: 2026-12-08
updated: 2026-12-08
section: entries
faq:
  - q: Does SwimSync know my league's events?
    a: No. Club, Masters and summer league meets each set their own events, so SwimSync has no built-in program for them. Give the AI the host's event list and it writes the events from that.
  - q: How do I enter age groups like 8 and under?
    a: They come from the host's event list. The AI writes each event with its age group, such as 8 and under or 9-10, and shows you the list to check.
  - q: What event limits does SwimSync check for a club meet?
    a: Whatever the meet sets. Tell the AI the meet's limits, or that it has none. Otherwise SwimSync checks the high school limits, which are its default.
  - q: Do I need grades for club swimmers?
    a: No. A club swimmer goes in with an age instead of a grade.
related: [send-entries-to-meet-host, swim-relay-entries, swim-meet-seed-times, meet-manager-entries-without-team-manager]
---

Club, Masters and summer league meets each set their own events, so start from the host's event list. Give it to your AI along with your lineup, and SwimSync builds the entries file with the host's event numbers and age groups. SwimSync has no built-in program for these meets, and the AI won't guess one.

The rest works the same as any meet: you get a zip to send to the host and a readback to check.

## Why does the host's event list matter so much?

Because event numbers decide where entries land in Meet Manager. Hy-Tek's guide says matching on event numbers is the best way to make sure entries go into the right event. A club or league meet's numbering, age groups and events are its own, so there's nothing safe to assume.

Any of these from the host works:

- **A Meet Events file**, the zip a Meet Manager host exports for teams. If your AI can't open it, use one of the others.
- **The meet announcement**, with its numbered event list.
- **A heat sheet** or a past file from the same meet.

The AI writes the events out and shows you the list. Check it against the host's before you go on.

## How are age groups entered?

Each event carries its age group, just as the host lists it. The AI writes them from the host's list, and the readback shows each one so you can check it, for example:

| Host's event list says | The readback shows (in a yards meet) |
|---|---|
| Girls 8 & under 25 free | Girls 8 & Under 25 Yard Freestyle |
| Boys 9-10 50 back | Boys 9-10 50 Yard Backstroke |
| Mixed 13 & over 200 free relay | Mixed 13 & Over 200 Yard Freestyle Relay |

Your swimmers go in with their ages instead of grades. The AI asks for anything it needs that's missing, like a swimmer's age or gender.

## What about event limits?

They're whatever the meet sets, so read the meet announcement. Then tell the AI one of these:

- The meet's numbers, for example "6 individual events, 8 in all."
- Whether exhibition swims count.
- That the meet has no limits.

This matters because SwimSync's default is the high school limit: four events, two individual. If you don't say otherwise, it checks your club swimmers against that. If a swimmer is over the meet's limit and you mean it, say so: the AI records your approval and the swimmer stays flagged at the top of the readback.

## What about Masters meets?

The same way. Masters meets set their own events and age groups, so give the AI the host's list, and give it your swimmers' ages. If the meet sets no limits, tell it.

## What about seed times?

If you have past meet files, give them to the AI. SwimSync merges them into a roster with each swimmer's best times, and a swimmer with no time in an event goes in as NT. Relay seeds come from you, or a time the same four swam. See [seed times for swim meet entries](/guides/swim-meet-seed-times).

Keep an eye on the course. A summer pool may be in yards or meters, and SwimSync keeps the two apart.

## Does the host have to use Meet Manager?

SwimSync makes the entries file for Hy-Tek Meet Manager. If the meet runs on something else, ask the host what file they take.

## How do you send it?

Download the zip from the link page, check the readback against your lineup, and email it to the host. See [how to send your entries to a meet host](/guides/send-entries-to-meet-host). SwimSync is new, so the first time, try the file on a copy of the meet.

## How SwimSync helps

SwimSync builds club, Masters and summer league entries from the host's own event list, with age groups, in Claude or ChatGPT, for free. It checks swimmers against the limits you give it and hands you a readback read from the zip. The AI can make mistakes, so check that readback before you send.

## Sources

- Hy-Tek Meet Manager 8, Import Meet Entries (match on event numbers): https://hytek.active.com/user_guides_html/swmm8/importmeetentries.htm
- Hy-Tek Meet Manager 6, Export Events for Team Manager: https://hytek.active.com/user_guides_html/swmm6/exporteventfortm.htm
