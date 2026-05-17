# PRD — Le monde de Jolyne

## Problem Statement

The existing pipeline generates generic flat-page picture books with no interactive or educational dimension. A creator wants to produce a specific, named book — *Le monde de Jolyne* — that doubles as an activity book for 4-year-olds: a bedtime dream narrative whose chapters each contain embedded mini-game activity pages (spelling, maths, memory, counting). The current toolchain has no concept of chapters, activity page types, structured game data, or the aesthetic controls needed to make the book beautiful and age-appropriate. The pipeline must be extended to support all of this while remaining a single CLI run with no manual post-processing.

## Solution

Extend the existing CLI pipeline with:

1. A **chapter-based story model** — a book is now a sequence of named chapters, each with a type (`narrative`, `spelling`, `math`, `memory`, `counting`) and a configurable mix of story pages and activity pages.
2. **Four activity renderers** — one per mini-game type — that draw structured interactive content (grids, blanks, card pairs, counting scenes) directly onto PDF pages using PDFKit.
3. An **extended `book.config.json`** schema that lets the creator describe the full chapter arc, art style, and activity parameters for *Le monde de Jolyne* without touching code.
4. An **aesthetic layer** — pastel palette, rounded activity boxes, chapter-divider splash pages, decorative borders — controlled through a `theme` block in config.

The story arc is fixed for this book:

| Chapter | Zone | Pages |
|---|---|---|
| 0 — Ouverture | Narrative | 2 |
| 1 — Le Château des Lettres | Spelling castle | 4 |
| 2 — Le Donjon de Glace | Math dungeon (ice cube golems) | 4 |
| 3 — La Prairie de la Licorne | Memory game (unicorn) | 4 |
| 4 — Le Chemin des Animaux | Counting path | 5 |
| 5 — Le Réveil | Narrative (family ending) | 3 |

Total: **22 story/activity pages** + chapter-divider splash pages = **28 pages**.

## User Stories

1. As a creator, I want to describe the full dream-narrative arc in `book.config.json` as an ordered list of chapters, so that the pipeline generates story + activity content for each chapter automatically without code changes.
2. As a creator, I want the opening pages to show Jolyne (a 4-year-old girl) closing her eyes in bed and drifting into a glowing dream world, so that young readers immediately identify with the protagonist and understand the framing device.
3. As a creator, I want the spelling-castle chapter to generate illustrated spelling activity pages where Jolyne must fill in missing letters of simple French words (3–4 letters, age 4), so that children practice letter recognition while following the story.
4. As a creator, I want the spelling castle to be visually enchanted — stone towers with glowing letter-windows, sparkling gate, friendly letter-creature guardian — so that the spelling activity feels magical rather than like homework.
5. As a creator, I want the maths-dungeon chapter to feature ice cube golems as the antagonists/puzzles, so that the characters are cute and non-threatening for a 4-year-old.
6. As a creator, I want the maths-dungeon activity pages to present simple additions and subtractions within the range 1–5, laid out as illustrated panels with a blank for the answer, so that the difficulty is appropriate for early learners.
7. As a creator, I want the dungeon aesthetic to be pastel-icy (crystal walls, soft blue-white palette, snowflake motifs) rather than dark or scary, so that the "dungeon" framing reads as playful.
8. As a creator, I want the unicorn-meadow chapter to include a memory card game (pairs grid) as its activity pages, so that children exercise short-term memory while Jolyne helps the unicorn find lost things.
9. As a creator, I want the unicorn to be depicted as a rainbow-maned, sparkly character in a soft meadow, so that the visual register is warm and inviting.
10. As a creator, I want the memory grid to show 6 face-down illustrated pairs (12 cards, 3×4 grid), with each pair showing a distinct animal or magical object, so that the game is visually clear on a printed page.
11. As a creator, I want the counting-path chapter to show groups of animals along a winding forest path, with counting boxes beneath each group, so that children count animals and fill in the number to advance Jolyne toward the exit.
12. As a creator, I want the counting activities to progress from groups of 1 to groups of 10 across the chapter's activity pages, so that difficulty increases naturally as Jolyne walks the path.
13. As a creator, I want the final pages to show Jolyne opening her eyes to a warm morning scene — father, mother, and small brother gathered around the bed, sunlight through curtains — so that the book ends on a cosy, emotionally resonant family moment.
14. As a creator, I want each chapter to begin with a full-bleed splash page (chapter divider) showing the zone's title and a large thematic illustration, so that the transitions between dream-world zones feel cinematic.
15. As a creator, I want a configurable `theme` block in `book.config.json` that sets the pastel colour palette, rounded-corner radius, and border decoration style (stars, flowers, sparkles), so that the book's visual identity is consistent and beautiful without code changes.
16. As a creator, I want all activity pages to use a large, rounded, high-contrast font for activity instructions, so that a parent can read aloud while a 4-year-old participates.
17. As a creator, I want activity answer areas (blanks, counting boxes, answer panels) to be large enough for a child to write in with a crayon, so that the printed book is physically usable as an activity book.
18. As a creator, I want both a full-colour PDF (story + activity book) and a line-art PDF (colouring + activity book) generated per locale, consistent with the existing KDP dual-product model.
19. As a creator, I want the French locale to be the primary output for this book, so that the text, activity instructions, and word lists are all in French.
20. As a creator, I want the Claude prompt for each chapter's story pages to receive the chapter's zone type and theme as context, so that the narrative voice and vocabulary stay consistent with the dream-world zone.
21. As a creator, I want activity data (word lists, number ranges, pair sets, animal counts) to be configurable per chapter in `book.config.json`, so that I can tune difficulty and content without regenerating everything.
22. As a creator, I want intermediate chapter JSON files saved alongside the existing story JSON, so that I can re-assemble PDFs from saved chapter data without re-calling the Claude or image APIs.
23. As a creator, I want the pipeline to validate that all chapter activity data is well-formed before calling any image API, so that I catch configuration errors cheaply.
24. As a creator, I want a `--chapters` flag on the CLI to selectively regenerate only specific chapters, so that I can iterate on one zone without rerunning the entire book.
25. As a creator, I want the cover to feature Jolyne asleep in bed with a soft glowing dream world rising from her pillow, so that it immediately communicates the book's concept to a browsing parent.

## Implementation Decisions

### New module: `activity-schema`

A pure, stateless module of TypeScript types and Zod-style validators for all four activity shapes. No external calls. This is the canonical definition of what valid activity data looks like — all other modules import from here.

```typescript
// Sketch of key shapes (from prototype — trim to decision-rich parts):
type SpellingActivity = {
  word: string           // e.g. "lune"
  blanks: number[]       // indices of hidden letters, e.g. [1, 3]
  hint: string           // one-sentence hint in French
  sceneDescription: string
}

type MathActivity = {
  operand1: number       // 1–5
  operator: '+' | '-'
  operand2: number       // 1–5, result always 1–10
  result: number
  narrative: string      // e.g. "Le golem fond si tu trouves..."
}

type MemoryPair = { id: string; label: string; sceneDescription: string }
type MemoryActivity = {
  pairs: MemoryPair[]    // length === 6 for this book
  gridCols: number       // 4
  gridRows: number       // 3
}

type CountingActivity = {
  animal: string         // French name
  count: number          // 1–10
  question: string       // e.g. "Combien y a-t-il de lapins ?"
  sceneDescription: string
}

type ActivityPage =
  | { activityType: 'spelling'; data: SpellingActivity }
  | { activityType: 'math';     data: MathActivity }
  | { activityType: 'memory';   data: MemoryActivity }
  | { activityType: 'counting'; data: CountingActivity }
```

### New module: `activity-renderer`

Pure PDFKit rendering functions. Each function signature is `render*(doc: PDFDocument, data: *Activity, bounds: PageBounds): void`. No file I/O, no external calls. Renders:

- **`renderSpellingGrid`** — word with per-letter boxes, blanks shown as dashed outlines, decorative castle-themed border, hint text beneath.
- **`renderMathPanel`** — two operands + operator in large rounded boxes, blank answer box, ice-crystal decorative border, narrative text beneath.
- **`renderMemoryGrid`** — 4×3 grid of card backs (illustrated question-mark tiles); a legend strip beneath showing the pairs (for the print version, pairs are revealed as a legend so the activity works on paper).
- **`renderCountingScene`** — animal scene image occupying the top 60% of the page, a row of numbered boxes beneath, question text above boxes.

All renderers use the palette and decoration style from a `ThemeConfig` argument resolved from `book.config.json`.

### New module: `chapter-generator`

Responsible for generating one chapter's worth of pages (story + activity) by calling the Claude API with a chapter-scoped prompt. Returns a `Chapter` object. Validates page count and activity data shapes before returning. Stateless and testable by mocking Claude.

A `Chapter` has:
- `id: string`
- `type: ChapterType`
- `dividerPage: DividerPageData` (title + illustration prompt)
- `pages: StoryPage[]` — each page is either a narrative page or an activity page

### Modified module: `config-loader`

Extend `BookConfig` to support:
- `bookType: 'picture-book' | 'activity-story'`
- `targetAge: number`
- `artStyle: string` — freeform prompt fragment injected into every image prompt
- `theme: ThemeConfig` — palette (up to 5 hex colours), `cornerRadius`, `borderStyle: 'stars' | 'flowers' | 'sparkles' | 'none'`
- `chapters: ChapterConfig[]` — ordered list of chapter definitions, each with `id`, `type`, `theme`, `storyPages`, `activityPages`, and type-specific params (`words`, `range`, `pairs`, `maxCount`)

Validation: `activity-story` books must have at least one non-narrative chapter; word lists must contain only valid French strings; number ranges must have `min < max`.

### Modified module: `story-generator`

Rename internally to coordinate `chapter-generator` calls. Produces a `ChapteredStory` (array of `Chapter`) rather than a flat `I18nStory`. The top-level function remains the primary entry point called by `cli`.

### Modified module: `pdf-assembler`

Extend to iterate over `ChapteredStory`:
1. For each chapter, render a **chapter-divider splash page** (full-bleed illustration + chapter title + decorative subtitle).
2. For each page in the chapter, route to the existing narrative renderer or to `activity-renderer` based on `pageType`.
3. Activity pages receive no bottom text band; the activity itself occupies the lower portion of the page.

### New config file: `book.config.jolyne.json`

A ready-to-use config for *Le monde de Jolyne* encoding the full chapter arc described in the solution table above, with French word lists (`lune`, `étoile`, `rêve`, `nuit`, `chat`), math range 1–5, 6 memory pairs (animals: lapin, renard, hibou, papillon, hérisson, licorne), and counting animals (lapins, étoiles, champignons, papillons, grenouilles) progressing 1→10.

### Aesthetic decisions

- **Palette**: soft lavender `#E8D5F5`, mint `#C8EEDD`, warm peach `#FFE0C8`, sky blue `#C5E8FF`, cream `#FFF8EC`
- **Fonts**: a rounded display font for chapter titles and activity headings; the existing text font for narrative body
- **Activity box corners**: `cornerRadius: 12pt`
- **Border decoration**: `sparkles` style — small 6-pointed star path elements at box corners and midpoints
- **Chapter divider background**: full-bleed illustration (same image pipeline); title in large white rounded text with soft drop shadow

## Testing Decisions

A good test asserts the module's external contract — input shape in, output shape out, errors thrown for invalid input — without asserting on exact AI-generated text, pixel-level image content, or internal helper invocations.

**Modules to test:**

- **`activity-schema`** — each activity type: valid fixtures pass validation; missing required fields, out-of-range numbers, empty arrays all throw with descriptive messages. Zero external calls.

- **`activity-renderer`** — fixture activity data for each type → assert that calling the renderer on a PDFKit document object does not throw and produces a non-zero byte stream. Test that answer areas meet minimum size constraints (≥ 48pt width/height) so crayon usability is verifiable.

- **`chapter-generator`** — mock the Claude API; assert that the returned `Chapter` object has the correct number of story pages, the correct number of activity pages, and that activity data passes `activity-schema` validation. Test that an incorrect page count from Claude causes a retry or throws.

- **`config-loader`** (extend existing tests) — test the new `chapters`, `theme`, and `targetAge` fields: valid chapter configs pass; missing `words` in a spelling chapter throws; `maxCount < 1` in a counting chapter throws.

- **`pdf-assembler`** (extend existing tests) — use a fixture `ChapteredStory` with one chapter of each type (spelling, math, memory, counting) + narrative opening/closing. Assert both PDFs are produced, exceed a minimum size, and have the correct page count (story pages + activity pages + divider pages).

Prior art: existing tests in `src/tests/` mock the Claude SDK and use placeholder PNG generation — the new chapter-level tests follow the same pattern.

## Out of Scope

- Digital/interactive versions (ePub interactivity, touchscreen tap-to-reveal); the activity book is print-first.
- Auto-grading or answer-key pages (parents guide children verbally).
- Any character or zone beyond the five described in the story arc.
- English-locale output for this specific book (French primary; English translation can follow the existing locale mechanism later).
- Custom fonts bundled with the repo (system-safe or Google Fonts approach deferred).
- Audio narration or QR-code read-aloud links.

## Further Notes

- The "memory game" on a printed page works differently from a digital flip game: pairs are printed face-up as a matching exercise (draw a line between matching pairs), or the page is designed to be cut into cards. The PDF assembler should default to the **matching-lines** format (two columns, child draws a line) with the illustrated card-flip grid as a visual aid. This choice avoids the page-cutting requirement for parents.
- The ice cube golems should be described in every maths-dungeon scene description as friendly, round, smiling cubes with stubby arms — never menacing — to ensure the image generator produces age-appropriate results consistently.
- The counting chapter's final page (count = 10) should show the exit gate opening and Jolyne stepping through, functioning as both the last counting activity and the narrative transition to the ending chapter.
- KDP note: the 28-page count (including dividers and cover) fits within KDP's minimum page count for a 8.5×8.5 in perfect-bound book; verify bleed on chapter-divider pages follows the same 0.125 in spec.
