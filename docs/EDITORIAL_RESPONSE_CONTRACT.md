# Editorial Response Contract (v1)

How an outside writing assistant may answer a prompt made in the Editorial Studio. It names no provider. Atlas holds no API key and no SDK, and it makes no request: the owner copies a prompt out and pastes an answer back.

Code: `src/modules/press/bridge.ts`. Stored form: `bridge` in `src/core/press-schema.ts`. Tests: `src/modules/press/editorial.test.ts`, `e2e/editorial-bridge.spec.ts`.

## The way out

1. The prompt rests on an `external` [evidence packet](EVIDENCE_CONTRACT.md), built fresh. It inherits every Phase 6D restriction.
2. The owner chooses departments, kinds of article, excerpts (one at a time) and photographs. Life, travel, dreams, creative work and photographs are offered but never preselected, because the Studio marks their titles private. Ticking a title for the newspaper does not tick its department here. Money, people, practical life, career, letters and the journal cannot be chosen.
3. The complete text is shown as it would be copied. Single records can be left out.
4. The owner ticks **I have read this text and want to share it**. This confirms one exact text. Any change withdraws it, and changing back does not restore it.
5. Only then can the text be copied. Only then does the draft remember what was sent.

The prompt never holds the edition's headline, the owner's articles, captions, photograph ids or pictures. A photograph is mentioned as `P1 (landscape)`. A hidden photograph is not mentioned, even if it is ticked.

**What Atlas cannot promise.** Filters withhold titles and excerpts that name a known person or employer, or look like an identifier. They cannot recognise everything private in free text. The owner's own reading is the last check. Once the text is pasted elsewhere, Atlas cannot take it back.

## The answer

One JSON object. It may stand inside a code fence or after a sentence of introduction.

```json
{
  "contract": "atlas-editorial-response",
  "version": 1,
  "edition": "the request id from the prompt",
  "evidence": "the fingerprint from the prompt",
  "articles": [
    {
      "id": "a1",
      "kind": "article",
      "department": "literary",
      "headline": "Sixteen evenings",
      "subheading": "",
      "body": "Paragraphs separated by a blank line.",
      "references": ["E1", "X1"],
      "claims": [{ "metric": "library.pages@1", "value": 320 }],
      "quotes": [{ "reference": "X1", "text": "A queue is a promise about order." }],
      "photographs": ["P1"],
      "captions": [{ "photograph": "P1", "text": "" }],
      "uncertainty": "What the evidence does not show.",
      "notes": ""
    }
  ],
  "notes": ""
}
```

| Field | Rule |
|---|---|
| `contract`, `version`, `edition`, `evidence` | Must equal the prompt. Otherwise the whole answer is refused. |
| `articles` | 1 to 12 |
| `kind` | `lead`, `article`, `brief`, `spotlight`, `milestone`, `photo`, `quote` or `back`, and only a kind that was asked for |
| `department` | One from the prompt, or `editorial` |
| `headline`, `subheading`, `body` | At most 240, 600 and 12,000 characters. Plain text: markup is printed as it stands, never run. |
| `references` | At most 40, each one from the prompt |
| `claims` | Every figure used, with its metric and exact value |
| `quotes` | Word for word from an excerpt |
| `photographs`, `captions` | Only photographs the prompt offered |
| `uncertainty`, `notes` | At most 2,000 characters. Shown to the owner, never printed. |

An unknown field is refused, in the envelope and in an article. There is no field for a table, an id in the workspace, a command, a publication or a statement that something was checked.

## What is refused, and what is flagged

**The whole answer is refused** when it is longer than 200,000 characters, damaged or incomplete JSON, of another contract or version, for another edition or an earlier prompt, built on another fingerprint, or already read. It is also refused when the records of the period have changed since the prompt was made.

**One article is refused**, and the others kept, when it has an unknown field or is too long, repeats an id, has an unrequested kind or department, cites a reference or photograph that was not sent, or is a pull quote that does not repeat an excerpt.

**An article is kept and flagged** when a claimed figure differs from the evidence, a quotation is not the recorded wording, it cites nothing, it uses a number that is not in the evidence, or it contains markup.

An article without flags is not proven true. Atlas compares figures, references and quotations. It cannot judge a sentence.

## Review

- Every usable article becomes a **proposal** in the draft, marked *Waiting*. Nothing is printed.
- The owner reads it beside its evidence and its flags, edits it, uses it or sets it aside, one at a time.
- A front page or article that already has writing is replaced only by an explicit choice, after both texts are shown. If that writing changes in the meantime, the replacement is refused until it is compared again.
- Used text is stored as an ordinary piece with `origin: "External draft"`, the records it cites, and the nature *interpretation* (a pull quote is a *fact*: those are recorded words). New pieces start private.
- An approved headline and subheading are printed, on the back page too. Publishing a back page feature without a headline prints its text alone.
- Captions are taken only if the owner ticks them.
- The published page states how many pieces began with an outside assistant.
- Publishing removes the prompt, its evidence and all unused proposals from the edition.

A draft holds at most 60 proposals. A new prompt replaces the last one and its waiting proposals, and the Studio says so first.

## Versions

`version` changes when a field is added, removed or changes meaning. Atlas reads exactly one version. The evidence packet inside the prompt has its own version. A future in-app assistant may produce the same object, but must go through the same checks and the same review. It gains no right to publish.
