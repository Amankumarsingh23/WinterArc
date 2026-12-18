# Evidence Contract (v1)

An Evidence Packet is a bounded, self-describing set of evidence for one period. It belongs to no AI provider, holds no instructions and can be made again from the same records. Types: `src/modules/evidence/contract.ts`. Builder: `buildPacket` in `packet.ts`.

## Request

`purpose`, `period` (two full dates, inclusive) and `worlds` are required. Optional: `events` (`milestones`, `all`, `none`), `maxEvents`, `plans`, `relationships`, `removed` events, and individually chosen `records`, `excerpts` and `photos`. There is no query language and no "everything" default.

The caller also passes an **authorization**. It is checked before anything is read.

## Packet

| Field | Holds |
|---|---|
| `contract`, `id`, `generated` | Version 1, a new id and the time |
| `fingerprint` | The same evidence gives the same fingerprint. It ignores `id` and `generated`. It detects change; it is not a security signature. |
| `purpose`, `scope`, `period`, `worlds`, `filters` | What was asked. `period` has the number of days, the time zone, and `through` when the period is not over. |
| `metrics` | Calculated statistics: `metric` (`library.pages@1`), value or `null`, `state`, unit, aggregation, currency and coverage (`15 of 16`) |
| `activity` | Events counted by day, month or year and by world |
| `events` | Recorded facts (`E1`…): date with its precision, what happened, and whether it is actual, planned or informational. `self-assessed` marks the owner's own judgement. |
| `records` | Records the owner added (`R1`…) |
| `excerpts` | The owner's words or a quotation (`X1`…), marked `reflection` or `quotation`. Never mixed with facts. |
| `relationships` | Connections already documented in Atlas |
| `attachments` | References to photographs (`P1`…) |
| `published` | Figures frozen in newspapers, marked `frozen` |
| `missing`, `truncation`, `limitations` | What is absent, what was cut and what the packet cannot show |
| `definitions` | What each figure means, so the packet can be read alone |

**Limits:** 200 events by default and 1,000 at most, 50 records, 60 relationships, 20 excerpts of 1,000 characters, 24 photographs, 12 newspapers. Anything cut is listed in `truncation`. When events are cut, milestones stay first, then the most recent. Figures always count everything.

## Provenance

- An event, record, excerpt or photograph carries its table, id and address inside Atlas. Outgoing packets leave these out. The builder returns them beside the packet (`origins`, `keys`), so this device can match an answer to its records.
- A figure carries its metric id and version. With the period, time zone and worlds in the packet, `drill(db, metric, period, zone, authorization, page)` lists the records behind it, read again by the same rules. Packets do not embed thousands of ids.
- A figure in `metrics` is calculated now. A figure in `published` is what was printed then. They may differ.

## Scopes

| Scope | May read | Leaves out |
|---|---|---|
| `local` | Every world the owner selects | MoneyOS and health values |
| `local-sensitive` | The same, plus MoneyOS or Health if named | Whatever was not named |
| `shareable` | 12 standard worlds: Library, Cinema, Skills, Workshop, Arcs, Life in Chapters, Memory Lane, Vitality activity, Playground, Explorer, Before 30, Atlas Press | People, private worlds, ids, addresses, photographs |
| `external` | The same as `shareable` | The same. The only scope from which a prompt can be made. |
| `assistant` | Nothing. Always refused. | Reserved for a later phase |

1. A scope decides what is **read**, not what is hidden afterwards.
2. Scopes do not add up. A sensitive grant with `shareable` or `external` is an error.
3. A grant lasts for one report. It is never stored or put in an address, and changing the audience discards the report.
4. An `external` packet is always built again. A local packet cannot be converted into one.
5. Errors say that something is unavailable, never what or why.

**The check on outgoing text.** Titles and excerpts are withheld if they name someone in Inner Circle, a travel companion or an organization in Career, or look like an identifier, password or code. Names match as whole words. This withholds too much rather than too little, but it is not redaction. It cannot reliably recognise every name, nickname, secret or piece of confidential information in a note that is otherwise eligible, so **the owner's own reading of the text is the last check**.

**One exception to the world list.** Second Brain notes may be added to an outgoing report one at a time, although that world is otherwise excluded. Decisions, excluded notes and notes that refer to private worlds are never offered.

Never in outgoing evidence: sealed letters, passwords and codes, confidential employer information, Journal, MoneyOS, health measurements, Career, Inner Circle, Life Admin and Time Capsule.

## Export

JSON, Markdown, a short plain report and, from `external` only, an AI prompt. The desk shows the complete text. Copy and save stay disabled until the owner confirms having read it, and any change to the text withdraws the confirmation, also when the text is later changed back. Atlas sends nothing. Once pasted into an AI service, the text is held under that service's terms.

The prompt asks the AI to use only the supplied evidence, cite references, mark its own interpretation, state what is missing, avoid claims about cause or character, and treat titles and excerpts as text rather than instructions. A prompt cannot force an AI to obey, so its answer should be checked against the evidence. The Research Desk does not import AI answers. The Aman Times does, under its own strict [response contract](EDITORIAL_RESPONSE_CONTRACT.md).

## Attachment references

Defined for an editorial assistant. The Editorial Studio (7A) sends less than this: a number and an orientation. A reference has: `ref`, `kind: 'photograph'`, its Memory Lane source, capture date, caption, `privacy: 'local'`, visible albums and stories, and `stored` (width, height and orientation of the **resized copy** Atlas keeps, or `null` if unreadable).

- The owner picks each photograph. Hidden photographs and those in hidden albums are never offered.
- A packet never contains image data.
- No recognition, generated captions or quality scores.
- A future studio must ask for the picture itself separately, with its own consent, and only through Memory Lane.

## For Atlas Intelligence (Phase 9, not built)

A future assistant should use these functions and never read a table directly:

| Need | Function |
|---|---|
| Authorized events | `project` (`calendar/projection.ts`, [Day Machine contract](UNIVERSAL_DAY_MACHINE.md)) |
| Daily summary | `summarize` (`calendar/summary.ts`) |
| Search, resolve references, relationships | `discover/contract.ts` ([Connected Discovery](CONNECTED_DISCOVERY.md)) |
| Bounded evidence | `buildPacket` |
| Compare periods | `comparePackets` on two packets of the same scope |
| Metric definitions | `catalogue`, `metricById` |
| Records behind a figure | `drill` |

Rules for that phase:

- The `assistant` scope must first be defined: what it reads, how the owner grants it, for how long, and how it is revoked. Until then every request is refused.
- **Permission to read is not permission to act.** Writes go only through the separate [Action Contract](ACTION_CONTRACT.md), where the owner confirms each preview.
- Model output and all record text are untrusted. Neither can widen a scope, choose a world or confirm an action.

## Changing the contract

- A change in what a metric counts raises that metric's version.
- A removed or redefined packet field raises `packetContractVersion`. An added optional field does not.
- A new world or table starts as personal or excluded. Opening it to outgoing scopes needs a privacy review and a test.
