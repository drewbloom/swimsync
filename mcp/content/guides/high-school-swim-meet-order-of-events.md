---
title: High school swim meet order of events
seoTitle: High school swim meet order of events
description: The standard high school swim meet order of events, and how the event numbers change with JV first or varsity first, diving, and girls and boys together.
date: 2026-12-08
updated: 2026-12-08
section: rules
faq:
  - q: How many events are in a high school dual meet?
    a: Eleven swimming events, or twelve with diving. If JV and varsity each get their own event numbers, that doubles to 22 or 24.
  - q: Where does diving go?
    a: Traditionally fifth, between the 50 free and the 100 fly. Since 2018 the NFHS rules let non-championship meets hold diving first, last or alongside the swimming, so check the host's event list.
  - q: Is there a break in a high school swim meet?
    a: It depends on your state. Iowa's manual, for example, requires a 10-minute break after the 50 free and after the 200 free relay in regular-season meets.
  - q: What if the host numbers events differently?
    a: Use the host's numbers. Meet Manager matches imported entries to events by number, so your file has to match the host's meet.
related: [high-school-swimming-event-limits, meet-manager-import-entries, swim-meet-entries-with-ai]
---

The standard high school swim meet order of events is: 200 medley relay, 200 free, 200 IM, 50 free, diving, 100 fly, 100 free, 500 free, 200 free relay, 100 back, 100 breast, 400 free relay. That's 12 events with diving, or 11 without. The event numbers depend on how the meet pairs JV with varsity, whether it has diving, and whether girls and boys share the meet. The host's numbering always wins.

## What is the standard order?

- 200 medley relay
- 200 freestyle
- 200 individual medley
- 50 freestyle
- Diving
- 100 butterfly
- 100 freestyle
- 500 freestyle
- 200 freestyle relay
- 100 backstroke
- 100 breaststroke
- 400 freestyle relay

This is the order set by the NFHS rules (Rule 5-1-1). The rulebook is sold by subscription, but public documents confirm it. An NFHS rule interpretation from April 2026 refers to diving as "Event #5", and Idaho's handbook lists the same 11 swimming events in this order. A meet without diving drops it, and the 100 fly becomes the fifth event.

## Why do event numbers change?

The order stays the same, but each meet numbers it differently. Three things change the numbers.

**JV and varsity.** Some dual meets give JV and varsity their own event numbers. If JV goes first, the JV 200 medley relay is event 1 and the varsity 200 medley relay is event 2, and so on down the order. If varsity goes first, it's the other way round. Some meets have varsity only.

**Diving.** With diving, every event after the 50 free moves down by one slot, or by two if JV and varsity are numbered separately.

**Girls and boys together.** In a combined meet, girls' and boys' events can alternate, so girls' 200 medley relay is event 1 and boys' is event 2, or the other way round.

Put together, the same 12-event order can be numbered 1 to 12, 1 to 22, 1 to 24, or something else.

## What do the numbers look like?

Here are three common layouts, generated from SwimSync's built-in programs.

**Girls, with diving, JV first.** 24 events. Diving is events 9 (JV) and 10 (varsity).

{{events "high-school girls diving jv-first"}}

**Boys, no diving, varsity only.** 11 events.

{{events "high-school boys no-diving varsity-only"}}

**Girls and boys together, with diving, girls first, varsity only.** 24 events.

{{events "high-school girls-first diving"}}

These are examples, not national numbering. Your host may number the same meet another way.

## Where does diving go?

Traditionally, diving is the fifth event, between the 50 free and the 100 fly. A 2018 NFHS rules change (Rule 5-1-2a) lets non-championship meets hold diving first, last or at the same time as the swimming events. So the host's event list is the only sure guide to where diving sits and how it's numbered.

## Why do the numbers matter for entries?

Hy-Tek's guide for importing entries into Meet Manager says the best way to make sure entries land in the correct event is to match on event numbers. If your entries file numbers the 100 back as event 19 and the host's meet has it as event 20, your swimmers can end up in the wrong event or on the exception report of entries that didn't import.

So before you build entries:

1. Get the host's event list, a meet announcement, a heat sheet or a past file of the meet.
2. If you have nothing from the host, ask them three questions: diving or not, JV first or varsity first, and for a combined meet, girls or boys first.
3. Compare your numbers with the host's before you send the file.

See [Import entries in Meet Manager](/guides/meet-manager-import-entries) for the host's side.

## Is there a break during the meet?

It depends on your state. Iowa's manual, for example, requires a 10-minute break after the 50 free and after the 200 free relay in regular-season meets. Check your state's manual.

## How SwimSync helps

SwimSync has the standard high school order built in. Tell the AI girls, boys or both; diving or not; and JV first, varsity first or varsity only, and it prints the numbered list for you to check against the host's. If the host has sent anything, such as a Meet Events zip, a meet announcement or a past file, the AI uses the host's numbers instead. A meet with both girls and boys and separate JV events is numbered from the host's list, because those layouts vary too much to guess.

## Sources

- [NFHS Swimming and Diving Weekly Rule Interpretations, April 8, 2026 (hosted by MHSAA)](https://www.mhsaa.com/sites/default/files/sports/RuleInterpretations/260408-sw.pdf)
- [Idaho High School Activities Association: 2026 swimming handbook](https://idhsaa.org/asset/SWIM/2026%20Swimming%20Officials.pdf)
- [NFHS release on the 2018-19 rules changes (via OHSAA)](https://ohsaa.org/Sports/News/nfhs-release-reorganized-high-school-swimmingdiving-rules-address-event-clarity-definition-flexibility)
- [Iowa High School Athletic Association: Swimming manual](https://www.iahsaa.org/manuals/swimming/)
- [Hy-Tek: Import Meet Entries (Meet Manager 8)](https://hytek.active.com/user_guides_html/swmm8/importmeetentries.htm)
