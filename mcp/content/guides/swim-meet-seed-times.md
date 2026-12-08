---
title: Seed times for swim meet entries
seoTitle: Seed times for swim meet entries
description: What a seed time is, where it comes from, what NT means, and how relay seeds are set, from a coach's point of view when building meet entries.
date: 2026-12-08
updated: 2026-12-08
section: entries
faq:
  - q: What does NT mean on a meet entry?
    a: NT means no time. The swimmer is entered without a seed time, usually because they haven't swum that event yet. USA Swimming's rules, for example, put swimmers with no submitted time at the end when seeding preliminary heats.
  - q: Can a relay lead-off be used as a seed time?
    a: SwimSync uses a free relay lead-off as an individual free time when it's faster. Whether a meet accepts that as a seed is up to the meet, so ask the host if you're unsure.
  - q: Can I seed a relay from the swimmers' splits?
    a: You can work one out yourself and give it to the AI. SwimSync won't make up a relay seed, so without one from you it uses a time the same four swam, or NT.
  - q: Does SwimSync mix up yards and meters?
    a: No. It keeps a swimmer's best time in yards apart from their best in meters, and shows the course with each time.
related: [swim-relay-entries, edit-meet-entries-file, meet-manager-entries-without-team-manager, hy3-file]
---

A seed time is the time you enter a swimmer with in an event. It's usually their best recent time in that event. A swimmer with no time goes in as "NT," for no time. The meet uses seed times to put swimmers into heats and lanes.

Relays work a little differently: the coach gives the relay's seed, and there's more on that below.

## What is a seed time used for?

USA Swimming's rules define seeding as placing swimmers into heats and lanes by their submitted or preliminary times. Under those rules, the last heat is usually the fastest swimmers, and when seeding preliminary heats, swimmers with no submitted time go at the end, as the slowest.

So a seed time decides where a swimmer swims: which heat and which lane. High school and other meets can have their own seeding rules, so check the meet announcement if it matters.

## Where do seed times come from?

From times the swimmer has already swum, usually their best in that event. Hy-Tek's instructions note that Team Manager can use each swimmer's best time as the entry time. Without it, someone has to look the times up.

With SwimSync, you can give the AI your past meet files instead. SwimSync's `roster` merges them into one roster and keeps each swimmer's best time in each event. The AI uses those as seeds, and a swimmer with no time in an event goes in as NT. If you haven't said whether you want seed times, the AI asks.

| Where the time is from | How SwimSync uses it |
|---|---|
| A time in the same event in a past meet file | The swimmer's best one is the seed |
| The lead-off leg of a 200 free relay | Counts as a 50 free time, if it's faster |
| The lead-off leg of a 400 free relay | Counts as a 100 free time, if it's faster |
| No time in the event | NT |
| A time you give it | Your time wins |

## Does a relay lead-off count?

In SwimSync, yes. A 200 free relay's first leg is a 50 of freestyle, and a 400 free relay's is a 100. SwimSync's instructions tell the AI to count a 200 free relay lead-off as a 50 free time, and a 400 free relay lead-off as a 100 free time, and to use it if it's faster than the swimmer's best in that event.

That's how SwimSync builds seeds. It isn't a rule for every meet. If you're not sure your meet accepts lead-off times as seeds, ask the host, and tell the AI to leave them out if needed.

## How are relay seeds set?

A relay's seed comes from the coach. Many coaches work it out from the four swimmers' times or splits. SwimSync's instructions to the AI set a strict order:

1. **Your seed.** If you give a relay a time, that's the seed.
2. **A time the same four swam.** If you don't, the AI may use a relay time from your past meet files, but only if the same four swimmers swam it. For a medley relay, each has to have swum the same stroke.
3. **NT.** Otherwise the relay goes in as NT.

SwimSync never makes up a relay seed. If you want one worked out from splits, that call stays with you.

## What does NT mean, and is it OK to use?

NT means no time. It's normal for a swimmer's first try at an event, or for a relay that's never swum together.

Hy-Tek's Meet Manager has an import option for whether entries with No Time come in at all, so a host decides how to handle them. If you're sending several NT entries, ask the host whether that's fine. See [how to import entries into Meet Manager](/guides/meet-manager-import-entries).

## Do yards and meters matter?

Yes. A 50 free in a 25-yard pool and a 50 free in a 50-meter pool are different swims. SwimSync keeps a swimmer's best in yards apart from their best in meters, and shows the course with each time. It doesn't convert between them. If your past times are in a different course from this meet's, ask the host how they want them entered.

## What if a seed time looks wrong?

SwimSync warns when a seed time looks too fast for the event, for example a 3.05 in a 50 free, which is usually a typo. The warning doesn't stop the build. It shows up at the top of the readback so you see it.

Read the seed times in the readback against your notes either way. The AI can make mistakes, and only you know whether a time is right.

## How SwimSync helps

Give the AI your past meet files and SwimSync seeds each swimmer with their best time, counts free relay lead-offs, and enters NT where there's no time. It uses only your relay seeds, or a time the same four swam. You check it all in the readback, read from the finished zip.

## Sources

- USA Swimming 2024 Rules and Regulations (definition of seed; 102.5.1 on swimmers with no submitted times): https://www.usaswimming.org/docs/default-source/governance/governance-lsc-website/rules_policies/rulebooks/2024-mini-rulebook.pdf
- Hy-Tek Meet Manager 8, Import Meet Entries (Include entries with No Time option): https://hytek.active.com/user_guides_html/swmm8/importmeetentries.htm
- Hy-Tek's TM Lite instructions, as published by the LHSAA (Team Manager uses best times as entry times): https://www.lhsaa.org/siteuploads/editorimg/file/Swimming/Hytek_Instructions_revised2.pdf
