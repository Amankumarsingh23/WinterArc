# First experiment with an outside assistant

Everything here is fictional. The week is 7 to 13 December 2026. The prompt was made through the Editorial Studio, not written by hand.

| | |
|---|---|
| Edition | Sunday Edition `W 2026-12-07`, "The week of the lighthouse" |
| Edition id | `5b700690-b9df-4373-98c0-ebe78afa951c` |
| Request (`edition` in the answer) | `467cd699-9ed0-4be8-82dd-50741ded2c6f` |
| Evidence fingerprint (`evidence` in the answer) | `164856523391a50d59519005721a` |
| Prompt | [prompt.txt](prompt.txt) |
| Workspace | [fictional-workspace.zip](fictional-workspace.zip), ZIP v22 |
| Answer format | [Editorial Response Contract v1](../../../EDITORIAL_RESPONSE_CONTRACT.md) |

Restore the workspace only at the preview address, never in the live Atlas: the restore replaces every record there.

1. Open `http://127.0.0.1:4310/WinterArc/`. Press **Start your arc** and enter any names.
2. Open **Settings**, **Import backup**, choose `fictional-workspace.zip`, then **Replace all records** and **Confirm replace**.
3. Paste the whole of `prompt.txt` into the assistant. Copy its whole answer.
4. Open `http://127.0.0.1:4310/WinterArc/#/atlas/press/studio/5b700690-b9df-4373-98c0-ebe78afa951c?stage=writing`.
5. Under **Work with an outside writing assistant**, paste the answer and press **Check this answer**. Do not press **Make a new prompt**: that makes this answer an old one.
6. Read each draft beside its evidence. Choose **Use this draft** or **Set aside**.
7. Arrange photographs under **Stories and photographs**, look at **Layout**, then **Review and publish**.
8. Open the published edition and print it, or save it as a PDF.

Do not change the fictional records before step 5. Atlas would refuse the answer, because its evidence would be out of date.

The dream "Spend a night in a lighthouse" is ticked for this newspaper and is not in the prompt. The journal, the body weight, the captions and the working headline are also absent.

## Result, 19 December 2026

The experiment succeeded. The owner copied the prompt to ChatGPT, pasted its real answer into Atlas in their own browser, reviewed the drafts one by one, published the edition and saved it as a PDF of six pages.

- The answer held 12 articles: [answer.json](answer.json). All 12 passed, were approved by the owner and are in the edition. No figure, reference or quotation was flagged.
- The edition says: *12 pieces were drafted with an outside writing assistant and reviewed by the editor.* This credit is part of the page and is to stay.
- The answer copied through a chat box gained Markdown escapes (`\`, `&#x20;`, `\@`). Atlas refused that text as damaged JSON and changed nothing. `answer.json` is the same answer without the escapes.

The experiment showed two faults, both repaired since:

| Fault | Now |
|---|---|
| The back page lost its approved headline, "What a Record Can Keep", without a message | The headline and subheading are shown in the review, kept and printed |
| With the dark theme and **Background graphics** on, the margins and the rest of the last page printed dark | The paper is white in both themes, with background graphics on or off |

The same answer was then run again through the Studio, in a temporary profile with the dark theme: [screen](edition.png), [PDF with background graphics](edition.pdf), [PDF without](edition-background-off.pdf). Each has six white pages and all 12 pieces.

An edition published before the repair did not keep the headline. To add it, open the edition, press **Create corrected revision**, fill in **Back page headline** and **Back page standfirst** under **Writing**, and publish the revision. The text, the credit and the first publication date stay. The page then says that it was corrected.

### Printing it

- **Background graphics**: on or off.
- **Headers and footers**: off. Atlas prints its own page numbers.
- **Destination**: the browser's own **Save as PDF**. The owner's PDF was made with **Microsoft Print to PDF**, which stored no text, so nothing in it can be searched or selected. The PDFs here, made by Chromium itself, have selectable text.
