# Accessibility review and verification: ai-leaders.org

**Status: draft for review. This is not a statement of full conformance.**
The changes below address each item in the December 18, 2026 engineering review (R1–R9),
plus further issues our own audit and verification found. Independent verification
confirmed the fixes up to build e066602, and a check of the later fixes (9076cf1) also confirmed them; the last changes
were checked only by the regression suite and CI (see [Independent verification](#independent-verification)).
Several WCAG criteria still need manual or specialist review before anyone can claim
conformance; see the [coverage table](#coverage-by-success-criterion) and
[What still needs manual or specialist review](#what-still-needs-manual-or-specialist-review).

- Branch: `claude/awesome-turing-4cur26` (baseline `f50cc8c`, the code the live site runs)
- Prepared: December 19, 2026
- Not merged or deployed. The live site still runs the baseline code.

## Contents

1. [Standard and legal context](#standard-and-legal-context)
2. [Scope and inventory](#scope-and-inventory)
3. [Methods](#methods)
4. [Results](#results)
5. [Changes made](#changes-made)
6. [Remaining issues](#remaining-issues)
7. [What still needs manual or specialist review](#what-still-needs-manual-or-specialist-review)
8. [How to rerun the checks](#how-to-rerun-the-checks)

## Standard and legal context

- **Target: WCAG 2.1 Level AA**, for web pages and for conventional electronic
  documents such as PDFs. This is the technical standard in the DOJ's ADA Title II web rule
  (28 CFR 35.200).
- **Compliance dates.** Secondary sources report that an interim final rule (reported as
  91 FR 20902, published April 20, 2026) moved the dates to April 26, 2027 for public entities serving 50,000 people or more, and to
  April 26, 2028 for smaller entities and special districts. The required standard did
  not change. Secondary sources ([UPCEA](https://upcea.edu/doj-extends-accessibility-deadline-to-april-2027-policy-matters-april-2026/),
  [Accessible.org](https://accessible.org/news/doj-extends-ada-title-ii-web-compliance-deadline/),
  [Jackson Lewis](https://www.jacksonlewis.com/insights/doj-extends-public-entities-compliance-deadline-ada-related-website-accessibility-hhss-may-2026-deadline-still-looms))
  agree on the new dates. They disagree on the original 2026 date, and we did not read the
  Federal Register text directly. Confirm the dates with counsel.
- **Applicability is a legal question we have not answered.** Title II covers state and
  local government entities. AI Leaders is run by a nonprofit (1111 Philosophers Group)
  that works with public universities. Whether Title II applies directly, through
  contracts with those universities, or not at all is for counsel to decide. We used
  WCAG 2.1 AA because that is what was requested.
- **WCAG 2.2.** Criteria that exist only in WCAG 2.2 (2.4.11, 2.5.7, 2.5.8, 3.2.6,
  3.3.7, 3.3.8) are not Title II requirements. Where we found or fixed something under
  them, it is marked *advisory*.

## Scope and inventory

### Routes and page states

| Route | Page states covered |
| --- | --- |
| `/` | Hero, announcement banner, finalists panel, About, FAQ accordion, waitlist form (open, closed, unavailable, empty submit, invalid email, success, server error), mobile menu, desktop submenus |
| `/partners` | Hero buttons, offer and process sections, inquiry form (empty, invalid email, success, `#connect` deep link) |
| `/universities` | Same as `/partners`, with the university inquiry form |
| `/lessons` | Lesson list with progress, keyboard navigation to a lesson |
| `/lessons/:slug` (21 lessons) | Lesson content, AI tutor chat (send, log), assessment (empty, assess, record with email, invalid email, success), direct load and in-app navigation |
| `/lessons/<unknown>` | "Lesson not found" (on the live site this page stays on "Loading lesson..." forever) |
| `/graduation` | 34 finalist portfolio cards, stats |
| `/report` | Charts, data tables, testimonial carousel (play/pause, previous/next), syllabus viewer (expand/collapse) |
| `/orientation/` | Separate static page: six stops, quiz (errors and results), copy buttons |
| Unknown routes (e.g. `/nope`) | "Page not found" (on the live site this page is empty) |
| `/employers`, `/edu-partners` | Legacy redirects to `/partners` and `/universities` |
| `/?furqan` | Redirects to an external site. Not testable here. |

### Documents (PDF)

There is one PDF in scope: `public/ai-leaders-cohort-2-syllabus.pdf`, linked from
`/report`. The lesson file that mentions `2024-03-15_ProjectProposal_Draft01.pdf` only
uses that name as example text; it is not a file. No other PDFs, Word or PowerPoint
files are linked from the site.

### Out of scope or third-party

We did not test these. Each needs its own review, or an accessibility statement covering it:

- 34 external finalist portfolio sites, partner sites (latech.edu, louisiana.edu,
  osf.it.uic.edu, wordpress.org and others), GitHub, Slack, Microsoft Forms, and
  plato.courses (login and learning platform).
- Google reCAPTCHA v3, which is invisible but has a failure path; the plato.courses
  waitlist API; Gemini (AI tutor); and the Slack, email and Google Sheets services the
  forms call. All of these were stubbed in testing.
- Portfolio screenshot images from `s.wordpress.com/mshots`, which were stubbed. Their
  content was not reviewed. The cards treat them as decorative and name each link with the finalist's name.

## Methods

Automated scans support the review; they do not replace manual checks. We used
these methods:

1. **Automated rule checks.** axe-core 4.14.1 with the WCAG 2.0/2.1 A and AA tags, run on
   every route above, including all 21 lessons, and on the form error and success states.
2. **Scripted checks in a regression suite** (Playwright 1.63, Chromium; see `tests/a11y`):
   - Page titles: present and unique.
   - Language, one `h1`, and no skipped heading levels.
   - Reflow at 320 CSS px.
   - WCAG 1.4.12 text-spacing overrides at 320 px, checked for text clipped horizontally or vertically.
   - Route-change scroll position and focus.
   - Same-page link focus, the skip link, and the mobile menu (Escape, overflow at 320x256, Tab past the end).
   - Hover submenu dismissal.
   - Focused controls hidden under the fixed nav, found by walking backwards with Shift+Tab, with smooth scrolling on and at 320x256.
   - Focus outline in forced-colours mode.
   - Each form state and its focus and announcement targets.
   - Animations still running after 5 seconds, with and without reduced motion.
   - PDF structure.

   228 tests run on every pull request (`.github/workflows/accessibility.yml`). axe runs on every route
   at 1280x800 and, for eight routes (and the open mobile menu on two of them), at 375x667. The suite itself is
   type-checked in CI (`npm run typecheck:tests`).
3. **Contrast measurement in the browser.** Colours are computed after the oklch
   colours are resolved, against the real background. This covers the pairs from R4 and the new colours.
4. **Independent multi-method audit of the baseline.** Six methods were planned: axe and
   automation, keyboard and focus, reflow and visual, semantics and screen-reader proxy, code
   review by success criterion, and documents. A usage limit stopped the run: five methods
   finished, the documents method did not finish, and the adversarial re-check and the
   completeness critic did not run. Each finding from the five methods was reproduced or
   examined by hand before it was fixed. This found issues the December 18 review did not list.
5. **Independent post-fix verification of the fixed build.** Five agents: a keyboard walk at
   desktop, phone and a 400% zoom proxy; visual checks (reflow, real CSS zoom, text spacing, contrast, motion and
   forced colours); semantics and accessibility-tree inspection; and a code review of the
   full diff for regressions; and a check of the static orientation page and the PDF. Each finding was then adversarially re-checked, and a completeness critic reviewed the whole.
   Two more rounds followed on later builds (see [Independent verification](#independent-verification)):
   round 2 with four methods (behaviour of each fix, a full-site regression sweep, a code review
   of the diff, and the static page and PDF) plus a critic, and round 3, which re-checked the
   round 2 fixes by behaviour and by code and PDF review. New tests were checked against the
   code before the fix, to confirm that they fail there.
6. **PDF checks.**
   - pdf-lib structure checks (title, `/Lang`, `MarkInfo`, `DisplayDocTitle`, heading order, lists, figure alt text).
   - [veraPDF](https://verapdf.org/) 1.28.2 with the PDF/UA-1 profile, also run as a separate CI job (`tests/verapdf/pom.xml`).
   - `pdfinfo`, plus a page-by-page render comparison against the original: same content and colours,
     with small differences in line wrapping and spacing in the regenerated PDF.
7. **Live comparison.** A subset of the checks (axe on the main routes, titles, the lesson and
   "View All Portfolios" flows, and the partner form labels) was run read-only against
   https://ai-leaders.org. The live CSS, `/orientation/` page and PDF are byte-identical to the
   baseline, so the other baseline results (for example the 21 lesson pages) were measured on a
   local build of `f50cc8c`.
   No forms were submitted on the live site.

What we could **not** do here: test with a real screen reader (NVDA, JAWS,
VoiceOver, TalkBack), test on real phones or tablets, use browser zoom at 400% (we used a
320x256 viewport and CSS zoom as proxies), test in Firefox or Safari, use the real
third-party services, or review the PDF in Acrobat or PAC.

## Results

### Live site compared with the fixed build

The live site serves the baseline code. Its CSS bundle, its `/orientation/` page and the
PDF are byte-identical to the baseline. Its JavaScript differs only in minified variable names, from the
build-time environment.

| Check | Live site (baseline) | Fixed build |
| --- | --- | --- |
| axe WCAG 2.1 A/AA violations: `/` | label-content-name-mismatch (3) | none |
| `/partners` | color-contrast (3), label-content-name-mismatch (2) | none |
| `/universities` | color-contrast (7) | none |
| `/lessons` | color-contrast (25) | none |
| 21 lesson pages † | color-contrast (21 in total) | none |
| `/graduation` | color-contrast (18) | none |
| `/orientation/` | label-content-name-mismatch (6) | none |
| `/report` | none | none |
| Distinct titles across the 21 lesson pages † | 1 (generic home title) | 21 |
| Lesson pages that scroll themselves on direct load † | 21 of 21 | 0 |
| `/lessons` to lesson 0.1: heading in view after 1.5 s | No (scrollY 365, `h1` at -104 px, focus on `body`) | Yes (scrollY 0, focus on `h1`) |
| Home "View All Portfolios" to `/graduation` | Landed at scrollY 242 with focus on `body` (in our scripted path) | scrollY 0, focus on `h1` |
| `/partners` form: visible required markers | None | "(required)" on every field |
| `/nope` and an unknown lesson | Empty page, or "Loading lesson..." forever | "Page not found" / "Lesson not found" with a link back |
| Syllabus PDF, veraPDF PDF/UA-1 | Fail (6 rules; ~8,000 failed checks; no tags, no language) | Pass |

† Measured on a local build of the baseline (`f50cc8c`), not on ai-leaders.org: our live run
used a mistyped lesson address. The other rows were measured on the live site.

Notes on the spot checks in the request:

- **Generic title on `/lessons` and the Typing & Clarity lesson.** Reproduced on the live site, and fixed.
- **Heading shown briefly, then the view scrolls below it.** Reproduced: the AI tutor
  chat called `scrollIntoView` on mount, which scrolled the whole window. Fixed by scrolling only the chat
  log. A regression test checks that `scrollY` stays at 0 and the `h1` stays in view.
- **"View All Portfolios" opened at the top in your path.** In our scripted path
  (scroll to the button, then activate it), the live page landed partway down with focus on
  `body`. The independent keyboard audit saw the same thing. The outcome depends on scroll
  position and timing, which explains the different observations. The fix now starts each new
  page at the top and moves focus to its heading (on back/forward, the browser restores the
  previous position instead).
- **No visible required markers on `/partners`.** Reproduced and fixed. We also tested
  required status and submission behaviour on the fixed build with stubbed services: empty submit,
  invalid email and success all work. We did not submit the live form.
- **File path.** The PartnerForm file is `src/components/partners/PartnerForm.tsx`. It is now a small
  wrapper around the shared `src/components/forms/InquiryForm.tsx`.

### Regression suite

`npm run test:a11y`: 228 tests, all passing on the fixed build in Chromium. `npx tsc -b` and
`npm run typecheck:tests` pass. veraPDF 1.28.2 reports PASS for the syllabus PDF on PDF/UA-1. `npm run lint` reports 2 errors that already existed at baseline, on lines this branch does not touch
(`Layout.tsx` setState inside an effect, and `services/ai.ts` `any`).

### Independent verification

Separate agents ran each method on their own and wrote their own scripts. They did not use this
branch's test suite as evidence. Each method's findings then went to an adversarial
verifier, which tried to reproduce and refute them, and a completeness critic reviewed the whole
run. All of this ran in Chromium against local builds with stubbed services.

**Baseline audit (f50cc8c).** Five of the six planned methods finished: axe and automation,
keyboard and focus, reflow and visual, semantics, and code review by success criterion. The
documents method, the adversarial verifiers and the critic did not run, because a usage limit
stopped the run. Every finding from the five methods was reproduced or examined by hand before
being fixed. This is how the "New" rows in the changes table were found.

**Post-fix verification, round 1 (build aadd8c6).** Five methods, each with an adversarial verifier, and a critic.

| Method | Fixes confirmed working | Problems confirmed | Of those, caused by this branch |
| --- | --- | --- | --- |
| Keyboard and focus | 13 | 2 | 1 (hero CTA focus ring) |
| Visual, reflow, motion | 12 | 4, plus 1 unclear | 1 (same hero CTA) |
| Semantics and screen-reader proxy | 21 | 3 (1 more refuted) | 0 |
| Code review of the diff | 12 | 8 | 8 (a hash-decoding crash, clicks lost under the nav, a tokenizer hang, a stale error summary, and 4 test and CI gaps) |
| Static page and PDF | 15 | 5 | 0 |

Every confirmed problem has since been fixed and covered by a regression test, in commits
5222e36, 14d2a44, 3b2a98e, 6fcd4f8, f78e362 and 9d50a46. That includes the two WCAG 2.2-only
items (the quiz retake keeps your answers, and nav targets no longer overlap). The pre-existing problems it surfaced were:
- the syllabus modules had no heading or list structure;
- the mobile menu's same-page links didn't scroll;
- the sticky tutor input was out of view on short screens;
- the syllabus fade, the orientation copy fallbacks and the dark-mode placeholder.

The refuted item, the mobile menu's `aria-controls` pointing at a missing element, is not a
failure, but it was tidied anyway. The critic's gap check added these, all now fixed:
- the active submenu section was shown by colour only;
- carousel slide changes made by the user while it was held by focus weren't announced;
- tutor replies would show raw markdown.

It also flagged untested areas, which are listed under manual review below.

**Post-fix verification, round 2 (build 9d50a46).** Four methods, each with an adversarial
verifier, and a critic. Across the four methods there were 75 confirmations of the roughly 18
fixes under test (most fixes were checked by more than one method). The same round found that
several of those fixes were only partly working; those problems are listed below.

| Method | Fixes confirmed working | Problems confirmed | Of those, caused by this branch |
| --- | --- | --- | --- |
| Behaviour of each fix (keyboard, mouse, 375 and 320 px, motion settings) | 20 | 6 | 3 |
| Full-site regression sweep (all routes, axe, Tab walks, reflow, text spacing, forced colours) | 20 | 1 | 1 |
| Code review of the diff since round 1 | 18 | 8 | 6 |
| Static orientation page and PDF | 17 | 7 | 2 |

"Caused by this branch" uses the adversarial verifiers' judgement. No problem was refuted. Several appeared under more than one method, so the 22 rows describe 16 distinct problems:

- **Moderate, caused by this branch.** After moving between pages within the app, the
  submenu's `aria-current="location"` marker went stale: a section id shared between pages
  (`#connect`) stayed marked on the wrong page, and the new page's sections were not tracked.
  Direct page loads were correct. (Baseline had the same stale state, but shown only by colour.)
- **Moderate, already at baseline.** Two quick presses on an orientation channel button left it
  stuck on "Copied", so its visible label was no longer part of its name (2.5.3).
- **Minor, PDF.** The parent tree still pointed 48 pieces of list content at `LI` after they had been
  moved into `LBody`; the module headings' tag text read "MODULE 0Foundations"; the "≤" in
  "≤12 weeks" mapped to a private-use character, so it would be read as "12 weeks"; the tag text
  has no space at soft line breaks.
- **Minor, forms.** Editing a marked field cleared its error and the summary even when the value
  was still invalid, and the summary's count ("4 fields") didn't change as fields were fixed.
- **Minor, others.** The channel-name copy fallback lost its selection after 4 seconds, while the
  announcement still said it was selected. The carousel announcement ran paragraphs together
  ("future.This"), and its status kept describing an old slide after autoplay moved on. Markdown
  headings in tutor replies would become real `h1`/`h2` elements inside the log. Inline code
  showed CSS backticks that are read aloud. With text spacing increased at 320 px, the menu
  button was pushed 2 px off screen. At 320 px the quiz overflowed its card by 12 px with
  fallback fonts. The orientation intro said "five stops" while the stepper shows six. The
  orientation copy buttons showed "Copied" while their name still said "Copy …" (2.5.3).
- **Advisory.** The scroll-clear-of-the-nav nudge still fired on mouse clicks into text fields,
  because text fields match `:focus-visible` on mouse focus too.

All of these were fixed in e066602, except the PDF soft line-break joins (see
[Remaining issues](#remaining-issues)). 14 of the 15 new or changed regression tests failed on the
code before the fix. The 320 px quiz test did not at first: the overflow only appears with wider
fallback fonts, so the test was changed to force a wider font, and it then failed on the old code.
The orientation intro wording has no test. The
critic also noted limits on the round 2 evidence:
- every method used Chromium only, with no real screen reader;
- 1.4.4 at 200% desktop zoom, 1.3.4 landscape, alt-text quality and 3.2.3/3.2.4 consistency
  between the orientation page and the app were not tested;
- some fixes were confirmed by reading the code rather than by behaviour: the tutor "Thinking…"
  pulse under a slow reply, and the old fragment crash, because no build that crashed was served;
- the old swallowed mouse clicks could not be reproduced (that build was not served either);
- the inquiry success panel was reached only with reCAPTCHA stubbed, never with the real service;
- cross-page links in the mobile menu were tested on one link, and tutor rendering on 3 of the 21 lessons.

**Post-fix verification, round 3 (build e066602).** Two methods, each with an adversarial
verifier: behaviour (keyboard, mouse, 1280/375/320 px, both motion settings, clipboard granted and
refused) and a line-by-line code review of the diff, with the PDF checked by the reviewer's own parser
and veraPDF. Between them they confirmed every fix from round 2 (the PDF structure was checked only by the
code-and-PDF method): the section marker, the nudge, the forms, the
carousel, the tutor, the orientation buttons and quiz, the 320 px nav and the PDF structure. Neither verifier disputed any
confirmation. Of 10 problems reported, 9 were confirmed and 1 refuted, and they describe 7 distinct items:

| Problem | Severity | Caused by this branch | Outcome |
| --- | --- | --- | --- |
| With text spacing and fallback fonts at 768–830 px, the "Sign Up" pill ran off the right edge (1.4.12) | minor to moderate | no (baseline had it) | reduced in 9076cf1, but CI on the draft PR showed it still happened with a wide fallback font (see below); fixed by letting the bar wrap |
| AI tutor links: every link opened a new tab, including empty (unsafe, blanked) and in-page links | advisory | yes | fixed in 9076cf1; only web links open a new tab, and unsafe ones are plain text |
| The menu button's focus ring lost about 3 px at the right edge at 320 px with text spacing | advisory | yes (left over from a round 2 regression) | fixed in 9076cf1 |
| After a successful inquiry, the submenu stopped marking "Get in Touch", because the confirmation replaces the section | advisory | no | fixed in 9076cf1 |
| PDF fix-up script: edge cases the current PDF doesn't contain (marked content in form XObjects, direct-object elements) | advisory (tooling) | yes (in the script this branch added) | fixed in 9076cf1, with a synthetic-PDF test |
| The "Please fix N fields" alert is re-announced each time a field becomes valid | advisory | yes | kept on purpose: the count stays true, and it changes at most once per fixed field (see Remaining issues) |
| Tall scrolling regions on `/report` take focus with their top under the nav | advisory (2.4.11, WCAG 2.2) | no | by design (see Remaining issues) |
| *Refuted:* after a mouse click, focus moved by assistive technology would miss the nudge | — | — | the browser's own scroll into view honours `scroll-padding-top`, so the field still lands clear of the nav |

**Check of the round 3 fixes (build 9076cf1).** A code-and-behaviour checker, with an adversarial verifier,
confirmed every change:
- Tutor links were checked on 27 markdown cases.
- The nav was checked at every width from 320 to 1400 px with and without text spacing (in Inter; see manual review item 16). 9076cf1 also fixes an overlap that the
  live code has at 768–982 px even without text spacing.
- The submenu marker was checked on all 11 targets, in scroll sweeps and after the inquiry confirmation. Its observer
  fires only about 2 times a second while the tutor is replying and not at all when idle.
- The regenerated PDF passed veraPDF and the checker's own structure walk.

It confirmed 3 latent advisory items. Two were in the PDF script: loose list content placed after existing parts moved later in
the reading order, and a direct-object list item was skipped silently. The third was in tutor links: protocol-relative links weren't treated as
external, and titles were dropped. All three were fixed afterwards with tests that fail on the code before the fix;
those last changes were checked by the full suite only. A separate audit of this README and the PR description
found overstatements, which have been corrected here.


### Coverage by success criterion

All 50 WCAG 2.1 Level A and AA success criteria, with how each was checked on the fixed build and what is
still open. "Pass" means no failure was found by the methods listed; it is not a conformance statement.
"SR" is screen reader. Every browser check ran in Chromium only.

| Criterion | How it was checked | Result on the fixed build | Still needed |
| --- | --- | --- | --- |
| 1.1.1 Non-text Content | axe; semantics audit; PDF figure alt | Pass (alt present; decorative images hidden) | Alt-text accuracy (manual item 5) |
| 1.2.1–1.2.5 Audio and video | Inventory and code search: no audio or video on the site | Not applicable as far as found | Confirm lessons don't link to the organisation's own media (item 10) |
| 1.3.1 Info and Relationships | axe; outline tests on every route; semantics audits; PDF tag checks | Pass, apart from the PDF tag-text word joins (Remaining issues) | SR test; PDF in Acrobat |
| 1.3.2 Meaningful Sequence | Semantics audit; DOM order; PDF structure order test | Pass | PDF reading order in Acrobat |
| 1.3.3 Sensory Characteristics | Not checked systematically | Unknown | Content review (item 10) |
| 1.3.4 Orientation | Code search: no orientation lock | Pass by code review | Landscape phone test (item 3) |
| 1.3.5 Identify Input Purpose | Scripted autocomplete tests | Pass | — |
| 1.4.1 Use of Color | Audits; tests for link underline, quiz grading, submenu marker | Pass | Forced colours on real hardware |
| 1.4.2 Audio Control | Code search: no audio | Not applicable | — |
| 1.4.3 Contrast (Minimum) | axe; computed-colour measurements | Pass | Recheck near-threshold values with real fonts (item 16) |
| 1.4.4 Resize Text | Inferred from reflow tests | Not directly tested | 200% browser zoom (item 3) |
| 1.4.5 Images of Text | Not checked systematically | Unknown (one product screenshot) | Content review (item 10) |
| 1.4.10 Reflow | 320 px test on every route; 320x256 proxy | Pass | Real 400% zoom (item 3) |
| 1.4.11 Non-text Contrast | Measurements of borders, dots, chart segments, focus rings | Pass | — |
| 1.4.12 Text Spacing | Override tests at 320 px on every route (once also with a wide fallback font); nav at 320 and 768–1200 px in a wide font | Pass | — |
| 1.4.13 Content on Hover or Focus | Submenu Escape test; finalist cards | Pass | — |
| 2.1.1 Keyboard | Keyboard walks in three verification rounds; scrollable regions focusable | Pass | Firefox and Safari (item 2) |
| 2.1.2 No Keyboard Trap | Keyboard walks; mobile menu tests | Pass | Firefox and Safari |
| 2.1.4 Character Key Shortcuts | Code search: only Escape and arrow keys while focus is in the carousel | Pass by code review | — |
| 2.2.1 Timing Adjustable | Carousel is pausable and holds on focus | Partly checked | reCAPTCHA token expiry (item 14) |
| 2.2.2 Pause, Stop, Hide | Animation tests (stop within 5 s; reduced motion); carousel pause | Pass | — |
| 2.3.1 Three Flashes or Below Threshold | Inspection only | Nothing seen to flash | Flash analysis (item 11) |
| 2.4.1 Bypass Blocks | Skip-link test; landmarks on `/orientation/` | Pass | SR check of `/orientation/` |
| 2.4.2 Page Titled | Title tests on every route | Pass | — |
| 2.4.3 Focus Order | Route-change and in-page focus tests; keyboard walks | Pass | SR and other browsers |
| 2.4.4 Link Purpose (In Context) | Semantics audit; link-name fixes | Pass | SR test |
| 2.4.5 Multiple Ways | Link crawl | Open: `/lessons`, its 21 lessons and `/orientation/` aren't linked from the main pages | Product decision (Remaining issues) |
| 2.4.6 Headings and Labels | Outline tests; label tests | Structure passes | Whether the wording is descriptive (item 10) |
| 2.4.7 Focus Visible | Focus-ring tests, including emulated forced colours and focus under the fixed nav | Pass | Real Windows High Contrast |
| 2.5.1 Pointer Gestures | Code search: no gesture handlers | Not applicable | — |
| 2.5.2 Pointer Cancellation | Code search: nothing acts on pointer down | Pass by code review | — |
| 2.5.3 Label in Name | axe; scripted checks, including the copy buttons | Pass | Speech input (item 9) |
| 2.5.4 Motion Actuation | Code search: no motion sensors | Not applicable | — |
| 3.1.1 Language of Page | Tests; PDF `/Lang` | Pass | — |
| 3.1.2 Language of Parts | Not checked | Unknown | Content review (item 10) |
| 3.2.1 On Focus | Code review; keyboard walks | Pass | SR arrow-through (item 12) |
| 3.2.2 On Input | Code review of selects and radios | Pass by code review | SR arrow-through (item 12) |
| 3.2.3 Consistent Navigation | The app shares one layout | Pass within the app | Compare `/orientation/` (item 15) |
| 3.2.4 Consistent Identification | Same as 3.2.3 | Pass within the app | Compare `/orientation/` (item 15) |
| 3.3.1 Error Identification | Form tests (summary, inline errors, re-checking on edit) | Pass | SR test |
| 3.3.2 Labels or Instructions | Visible labels and required markers, tested | Pass | — |
| 3.3.3 Error Suggestion | Messages give the expected format (email, phone, link) | Pass | — |
| 3.3.4 Error Prevention (Legal, Financial, Data) | Judgement: no legal or financial transactions | Not applicable as far as found | — |
| 4.1.1 Parsing | No duplicate ids on any route (WCAG 2.2 removed this criterion; the 2.1 errata treat it as always met) | Pass | — |
| 4.1.2 Name, Role, Value | axe; accessibility-tree inspection; `aria-current` and `aria-controls` checks | Pass | SR test |
| 4.1.3 Status Messages | Tests of form alerts, waitlist states, the tutor log and the carousel status | Mostly pass; see Remaining issues (waitlist messages, form "Thanks" after a failed delivery) | SR test |

## Changes made

Each change is listed against the December 18 review item (R1–R9) or as **new** (found by our audit).

| Item | Change | Main files |
| --- | --- | --- |
| R1 forms (3.3.1, 3.3.2, 4.1.3) | One shared inquiry form for Partners and Universities: visible "(required)" markers, `required` on inputs, custom validation (`noValidate`) with an error summary (`role="alert"`), focus on the first invalid field, errors linked with `aria-describedby`, inline reCAPTCHA errors instead of `alert()`, and focus on the "Thanks" heading after success. Waitlist: focus moves to the success message. Submit buttons use `aria-disabled` while busy, so focus is not lost; a guard stops double submits. | `components/forms/InquiryForm.tsx`, `partners/PartnerForm.tsx`, `universities/UniversityForm.tsx`, `WaitlistForm.tsx` |
| R2 motion (2.2.2) | `MotionConfig reducedMotion="user"` app-wide. The hero CTA glow, gradient and shimmer play once (4.5 s) and are skipped under reduced motion. The banner shimmer and pulse run once. Submit-button glows are static. Smooth scrolling only applies when motion is allowed. | `App.tsx`, `HeroCta.tsx`, `Hero.tsx`, `PartnerHero.tsx`, `UniversityHero.tsx`, `AnnouncementBanner.tsx`, `index.css`, `lib/motion.ts` |
| R3 route changes (2.4.3, 4.1.3) | On each route change: scroll to the top (or to the `#hash` target; on back/forward the browser restores the previous position) and move focus to the page `h1`, or to `main` if there is none. Same-page links and hero buttons scroll to the section and focus it. The skip link focuses `main`. | `Layout.tsx`, `lib/motion.ts` |
| R4 contrast (1.4.3, 1.4.11) | Step numbers raised from white/30 to white/60 (7.3:1; the numbers are also hidden from screen readers and repeated as "Step N:" text). Lesson card text zinc-500 → zinc-400 (6.75:1). Back link to zinc-300 (14.2:1). Graduation role line to gray-400 (7.5:1). Input borders to zinc-500 (3.7–4.4:1). "Submit to Record" button green-600 → green-700. | `PartnershipProcess.tsx` (both), `UniversityRequirements.tsx`, `Lessons.tsx`, `LessonDetail.tsx`, `Graduation.tsx`, forms |
| R5 titles (2.4.2) | `/lessons` is titled "Curriculum Lessons". Each lesson is titled with its own name. The 404 page and "Lesson not found" have their own titles. | `Lessons.tsx`, `LessonDetail.tsx`, `NotFound.tsx` |
| R6 names and headings (1.3.1, 2.4.4, 2.5.3) | Graduation cards: each link is named by its visible name, school and role; the screenshot is decorative (`alt=""`); the initials and hint are hidden from screen readers; the list is a `ul`; card headings are `h2`. `/lessons`: heading order fixed with hidden section `h2`s and lists. Finalist panel, About and orientation stepper: accessible names now contain the visible label (2.5.3). | `Graduation.tsx`, `Lessons.tsx`, `FinalistsPanel.tsx`, `About.tsx`, `public/orientation/index.html` |
| R7 PDF (1.3.1, 2.4.2, 3.1.1) | The syllabus PDF is regenerated from the HTML syllabus as a tagged PDF: correct title, `/Lang en`, title shown in the window, one H1 and six H2s, lists, and figure alt text. It is then post-processed so decorative content is marked as artifacts and custom tags are mapped to standard types, with XMP metadata added. It passes veraPDF PDF/UA-1. Its pages have the same content and colours as the original, with some lines wrapping differently. | `scripts/build-syllabus-pdf.mjs`, `scripts/pdf-ua-fixups.mjs`, `public/ai-leaders-cohort-2-syllabus.pdf` |
| R8 autocomplete (1.3.5) | Waitlist: `url` for links; `organization`, `organization-title` and `tel` where they fit; `name` and `email`. Partner/University forms: `organization`, `name`, `email`. | `WaitlistForm.tsx`, `InquiryForm.tsx` |
| R9 lesson tools (2.4.7, 3.3.1, 1.4.3) | No more `prompt()` or `alert()`: a labelled "Your work" field, a labelled email field to record completion, and inline errors. Success moves focus to the "Lesson Completed!" heading. Visible focus rings. The chat is a named `role="log"` that keyboard users can scroll, with "You:" and "Tutor:" labels; focus stays in the input after sending. An unknown lesson shows "Lesson not found". | `LessonAssessment.tsx`, `LessonChat.tsx`, `LessonDetail.tsx`, `lib/lessons.ts` |
| New: lesson page jump (2.4.3) | The chat no longer scrolls the window on load or when a message is sent; only the log scrolls. | `LessonChat.tsx` |
| New: 404 (2.4.2, 3.2.3) | Unknown routes show a "Page not found" page with a heading, a title and a link home. Previously the page was empty. | `NotFound.tsx`, `App.tsx` |
| New: reflow and text spacing (1.4.10, 1.4.12) | Long words and URLs wrap (`overflow-wrap`). The chat input can shrink. Headings and stats wrap. The report cost panel collapses to one column. The completion bar's values are repeated in its legend. The orientation channel names wrap. | `index.css`, `LessonDetail.tsx`, `LessonChat.tsx`, `Hero.tsx`, heroes, `Graduation.tsx`, `FinalistsPanel.tsx`, `Report.css`, `report.html`, orientation |
| New: report tables (2.1.1) | The two horizontally scrolling tables can receive keyboard focus, are named after their captions, and show a focus outline. | `report.html`, `Report.css` |
| New: mobile menu (1.4.10, 2.4.3) | The menu scrolls when it is taller than the screen; at 400% zoom it used to cut off links. Tabbing past the last link closes it, so focus doesn't land on content hidden behind it. Escape returns focus to the menu button. | `Layout.tsx` |
| New: fixed nav covering focus (2.4.7; 2.4.11 advisory) | A focused control that would sit under the fixed nav is scrolled clear of it, and `scroll-padding-top` matches the nav height. | `Layout.tsx`, `index.css` |
| New: hover submenus (1.4.13) | A submenu opened by hovering closes with Escape without moving the pointer. | `Layout.tsx` |
| New: forced colours (2.4.7) | Focus outlines are restored in Windows High Contrast, where box-shadow rings disappear. | `index.css` |
| New: report structure (1.3.1, 1.1.1) | The report's visual subheadings ("Strengths", "Gaps", "Top requests" and others) are now real `h3`/`h4` headings. The decorative quote mark in the carousel is hidden from screen readers (CSS alternative text). The numbered partnership steps are ordered lists. | `report.html`, `Report.css`, `PartnershipProcess.tsx` (both) |
| New: mobile menu structure (1.3.1, 2.4.4) | Section links are nested lists under their page link, so the two "Get in Touch" and two "Partnership Process" links keep their context. | `Layout.tsx` |
| New: orientation quiz (3.3.1, 1.4.1, 1.4.11) | The error is tied to the control it is about (`aria-invalid` plus `aria-describedby`) instead of always describing the name field. Grading is shown in words ("(your answer, incorrect)"), not only by colour, and the red "wrong" style now actually appears (it was overridden by a more specific selector). The name field and option borders meet 3:1 in light and dark themes. | `public/orientation/index.html` |
| New: use of colour (1.4.1) | The footer email link is underlined; before, only a slightly lighter colour (1.47:1 against the surrounding text) marked it as a link. | `Layout.tsx` |
| New: hover content (1.4.13) | Finalist cards no longer replace their details with "View portfolio" on hover; the hint appears beside them. | `FinalistsPanel.tsx` |
| New: carousel dots (1.4.11) | Unselected dots go from 1.55:1 to about 5.3:1, and the current dot is taller, so it doesn't rely on colour. | `Report.css` |
| New: labels (3.3.2, 2.5.3) | The AI tutor input has a visible label; it used to rely on a placeholder. Partner logo links now begin with the logo text ("UIC, University of Illinois Chicago"). The orientation "Copy address" button's name now starts with its visible label. Links to Slack and GitHub in the open-source callout say they open a new tab. | `LessonChat.tsx`, `Partners.tsx`, orientation, `OpenSourceCallout.tsx` |
| New: report course map (1.4.12) | With text-spacing overrides, the lesson, objective and artifact counts no longer spill into the next card. | `Report.css` |
| New: submenu focus (2.4.7) | Desktop submenu links show a 2 px focus ring; before, focus showed only as a 1.21:1 background tint. | `Layout.tsx` |
| New, advisory: targets (2.5.8) | Submenu toggles and the Slack and GitHub icons are at least 24 px. The Slack icon no longer fades to dark purple on hover. | `Layout.tsx` |
| New: problems caught in verification (2.4.7, 2.4.3) | The hero call-to-action buttons lost their focus ring, a regression from this branch (the press animation's inline shadow overrode it); they now use an outline. Same-page section links in the mobile menu focused the section without scrolling (pre-existing); they now scroll after the menu closes. | `HeroCta.tsx`, `Layout.tsx` |
| New: syllabus structure (1.3.1) | The syllabus modules are headings with lesson lists, in the HTML and the PDF. PDF list items wrap their content in `LBody`, and the module bookmarks read "Module N: Title". | `report.html`, `Report.css`, `scripts/pdf-ua-fixups.mjs`, PDF |
| New: report charts (1.4.11) | Chart segments and legend swatches have a light outline, so neutral parts meet 3:1; the legend shows counts. | `Report.css`, `report.html` |
| New: orientation follow-ups (4.1.3, 3.3.2, 1.4.3) | The channel-copy fallback really selects the name it says it selected (round 2 found the selection was then lost after 4 s; fixed in e066602). The email copy button's label comes back after a failed copy. The name field shows "(required)" and is kept on quiz retake. The dark-mode placeholder meets 4.5:1. | `public/orientation/index.html` |
| New: smaller follow-ups (4.1.2, 4.1.3, 2.4.7, 2.5.8 advisory) | `aria-controls` is set only while the mobile menu exists. After passing an assessment, screen-reader users hear what to do next. The tutor status pulses only while loading. The collapsed syllabus can scroll its last line clear of the fade. Desktop nav targets no longer overlap at tablet widths. | `Layout.tsx`, `LessonAssessment.tsx`, `LessonChat.tsx`, `Report.css` |
| New: code-review follow-ups (3.3.1, robustness) | The "Please fix…" summary goes away once every marked field is fixed (round 2 found it also went on any edit; fixed in e066602). A malformed URL fragment no longer crashes the page. The scroll-clear-of-the-nav nudge runs for keyboard focus only, so it cannot move a target out from under a mouse click. The PDF post-processor's tokenizer no longer hangs on unusual content streams. | `InquiryForm.tsx`, `WaitlistForm.tsx`, `Layout.tsx`, `scripts/pdf-ua-fixups.mjs` |
| New: completeness follow-ups (1.4.1, 4.1.3) | Submenus mark the section in view with `aria-current="location"` plus weight and a bar, not just colour (round 2 found it went stale after in-app navigation; fixed in e066602 and 9076cf1). Report carousel slides that the person changes are announced through a status region; autoplay is not announced. AI tutor replies render as markdown. | `Layout.tsx`, `Report.tsx`, `report.html`, `LessonChat.tsx` |
| New: final-verification follow-ups (1.3.1, 4.1.2, 3.3.1, 4.1.3, 2.5.3, 1.4.12) | The submenu's section marker is rebuilt on every route change and tied to the page it measured, so it never carries over to another page. The nav nudge tracks whether the last input was a pointer. Marked fields are re-checked as they are edited, and the summary's count follows them. Carousel announcements keep paragraph spaces, and the status is cleared when autoplay moves on. Tutor reply headings render as bold text, inline code has no read-aloud backticks, and links say they open a new tab. Orientation copy buttons keep their visible label in their name and can't stick; the selection fallback lasts until you move on; the quiz fits at 320 px; the intro says the quiz is stop 6. The menu button stays on screen with text spacing at 320 px. | `Layout.tsx`, `InquiryForm.tsx`, `WaitlistForm.tsx`, `Report.tsx`, `LessonChat.tsx`, `public/orientation/index.html` |
| New: PDF structure follow-ups (1.3.1, 4.1.2) | The parent tree follows content moved into `LBody`, the module headings carry `/ActualText` ("Module 0: Foundations"), and the "≤12" stat maps to a real "≤". | `scripts/pdf-ua-fixups.mjs`, `scripts/build-syllabus-pdf.mjs`, PDF |
| New: round 3 follow-ups (1.4.12, 2.4.7, 1.3.1) | Tighter nav spacing below the large breakpoint, so every control stays on screen with text spacing at 768–830 px and at 320 px. Tutor links: only web links open a new tab. The submenu follows sections that are replaced (the inquiry confirmation). The PDF fix-up handles marked content in form XObjects and direct-object elements, keeps loose list content in reading order, and stops with an error on list items it can't fix. Protocol-relative tutor links are treated as external, and link titles are kept. Axe now also runs at 375x667 and with the mobile menu open. | `Layout.tsx`, `lib/tutorMarkdown.tsx`, `LessonChat.tsx`, `scripts/pdf-ua-fixups.mjs` |
| New: nav wraps instead of overflowing (1.4.12) | CI on the draft PR, whose runner lacks Inter, rendered the nav in DejaVu Sans and found "Sign Up" off screen at 768 and 800 px and the menu button 4 px past the edge at 320 px with text spacing. The spacing tweaks in 9076cf1 only fit Inter. Now the bar wraps onto a second row only while its contents would otherwise overflow; the usual layout is unchanged (pixel-identical to the previous build at eight widths from 320 to 1280 px). The text-spacing tests pin a wide font, cover 1024 and 1200 px too, and check that the bar unwraps again. | `Layout.tsx` |
| Tooling | Playwright and axe regression suite (`tests/a11y`, type-checked with `tsconfig.tests.json`), CI workflow with a veraPDF job, `build:a11y` and `build:syllabus-pdf` scripts, lint fixes in touched files. | `playwright.config.ts`, `.github/workflows/accessibility.yml`, `package.json` |

## Remaining issues

These are known and not fixed in this branch. One, the PDF tag text with no spaces at line wraps, was confirmed
in verification as a minor 1.3.1 problem whose effect on real screen readers has not been observed. None of
the others came up as a confirmed WCAG 2.1 AA failure in the post-fix verification; each needs a decision, a content change or a check we couldn't do here.

| Issue | Why it is open | Suggested next step |
| --- | --- | --- |
| `/lessons` and the 21 lesson pages are live but nothing links to them; `/report` is linked only from the banner on `/partners` and `/universities` | Product decision (the December 18 review noted the lessons). A crawl of every visible link found no route into the curriculum from the main pages, and there is no sitemap or search. This bears on 2.4.5 Multiple Ways, if these pages count as part of the same set. | Link them from the navigation, or unpublish them. |
| `/orientation/` is not linked from the site | Reached from emails or links shared elsewhere. 2.4.5 judgement. | Confirm the intended entry points. |
| PDF tag text has no space where a line wraps (for example "for busy" tagged as "forbusy") or between stacked blocks ("Skillful AI use" + "Artifacts…") | Chromium emits no space glyph at soft line breaks: about 30 wraps and several stacked label/description blocks. Readers that use the text's position (`pdftotext`, pypdf, most viewers) insert the space; a reader that only joins the tag text would not. The module headings, where it mattered most, now carry `/ActualText`. | Check with Acrobat Read Out Loud and NVDA/JAWS. If they join the words, have the PDF remediated by a specialist or add `/ActualText` per paragraph. |
| Report carousel announcements | Slide changes the person makes are announced through a polite status region ("Testimonial n of 6: …"); autoplay is not. Not yet heard in a real screen reader. | Screen-reader test. |
| Labels styled as uppercase (`NAME`, `GET STARTED`) | Chromium exposes the transformed text. Some screen readers spell all-caps words out letter by letter. | Screen-reader test. |
| Waitlist "closed" and "unavailable" messages are not announced | They replace a loading message on page load, without user action. Arguably not a 4.1.3 status message. | Screen-reader test, then decide. |
| Home hero tagline "Connect to Living-Wage Careers." is an `h2` with no section under it | Best practice, not a failure. | Content and design decision. |
| Fixed nav takes about a third of the screen at 400% zoom | Not a 1.4.10 failure (no content lost) but tiring at high zoom. | Low-vision user test; consider a nav that hides when you scroll. |
| AI tutor chat height | Now capped to the window height (`min(600px, 100vh - 8rem)`), so the input stays reachable on short windows. With text-only enlargement to 200% the message area still gets small. Page zoom reflows correctly. | Low-vision user test. |
| Syllabus PDF: list items have no `Lbl`, and its URLs are plain text, not link annotations | veraPDF passes; PDF/UA allows lists without labels, and the printed URLs are readable. A reader can't follow them as links. | Specialist PDF review; add link annotations if people need to follow them from the PDF. |
| Back/forward navigation lets the browser restore the scroll position but moves focus to the `h1`, which can be out of view | By design: on back/forward we let the browser restore the scroll position and move focus to the `h1`, which can be out of view. | Screen-reader and keyboard test; decide whether to keep the scroll position or the heading in view. |
| Orientation "eyebrow" labels above headings (for example "Stop 2") are separate text, not part of the heading | Not a failure; screen readers hear them just before the heading. | Content decision; screen-reader test. |
| Orientation copy buttons briefly change their visible label to "Copied" | The accessible name now changes with it ("Copied channel name …"), so 2.5.3 holds, but a speech-input user who says "click Copy" during those 2 seconds may not match. | Speech-input test. |
| Orientation completion relies on a screenshot of the pass "ticket" uploaded to plato | People who are blind or have low vision, or who use switch access, may not be able to take or check a screenshot, and there is no text alternative to copy. This is a process question rather than a single success criterion. | Offer a copyable completion code or a direct submit; test the upload step in plato. |
| reCAPTCHA v3 rejection | With v3 there is no challenge: a person scored as a bot sees the error message, which offers the email address as the alternative. Not tested with the real service. | Test with the real service; keep the email alternative. |
| `/orientation/` has no skip link | It has `header`, `main` and `nav` landmarks and one page of content, so 2.4.1 is probably met by landmarks and headings. | Screen-reader check; add a skip link if the header grows. |
| Deep links (for example `/partners`) return HTTP status 404 on GitHub Pages | The deploy copies `index.html` to `404.html`, so the app renders correctly but with a 404 status. Not a WCAG issue; it affects link checkers, search engines and some monitoring tools. | Consider a host that supports SPA rewrites, or prerendered routes. |
| Submenu "current section" bar in forced colours | The bar is a box-shadow, which forced-colours mode removes; the bold weight and `aria-current` remain. | Check in Windows High Contrast; accept the weight cue or add a border. |
| The nav nudge leaves very tall focusable areas partly under the nav (the syllabus and goals scroll regions on `/report`, tall controls at 320x256) | Deliberate: an area taller than the space below the nav can't be fully shown, so it is left where the browser puts it, partly visible. Meets 2.4.7 (and 2.4.11 in WCAG 2.2, which needs it not entirely hidden). | None needed unless testing shows a problem. |
| The "Please fix N fields" alert is re-announced each time a field becomes valid | The count is kept true (round 2 found a stale count), so the `role="alert"` text changes at most once per fixed field. Screen-reader users hear "Please fix the 2 fields…" as they fix each one. 4.1.3 is met; whether this helps or interrupts is a user-testing question. | Screen-reader test; if it is too chatty, move the live count to a polite region and keep the alert for the submit message. |
| 2 lint errors | They predate this branch and are on lines it does not touch (`Layout.tsx` setState in an effect, `services/ai.ts` `any`). | Separate clean-up. |
| The Partner and University forms show "Thanks" even when the inquiry was not delivered | Pre-existing. The Slack and email services report failure by returning `false` instead of throwing, so the form's "wasn't sent" error never appears for delivery failures. The deploy workflow sets no email key, so in production the email channel always reports failure, and only Slack and Google Sheets carry inquiries. We did not change this: turning failed deliveries into errors without knowing the production configuration could show errors for inquiries that Google Sheets did record. It bears on whether the success message is true (4.1.3, 3.3). | Maintainers: confirm which channels production uses, then show the error when none of them accepted the inquiry. |
| CI checks the committed syllabus PDF but does not rebuild it from `report.html` | Rebuilding needs the web fonts and a browser; the two can drift apart if someone edits the HTML syllabus. | Run `npm run build && npm run build:syllabus-pdf` after any edit to the syllabus HTML, and commit the result. |
| AI tutor links with `tel:` or `ftp:` addresses show as plain text | react-markdown removes addresses outside its safe list (http, https, mailto, irc, xmpp); the text stays readable. | None needed unless the tutor is expected to give such links. |
| Verification evidence is not kept in the repository | The scripts and raw outputs behind the verification rounds were in a temporary session workspace and are not preserved. This README's summaries and the regression suite are the durable record. | Re-run the suite (`npm run test:a11y`), and keep the outputs of the manual and specialist reviews with this document. |

## What still needs manual or specialist review

Automated checks and scripted browser checks cannot settle these. Plan for each before any conformance claim:

1. **Screen readers.** NVDA + Firefox/Chrome and JAWS + Chrome on Windows, VoiceOver + Safari on macOS and iOS,
   TalkBack + Chrome on Android. Priorities: route-change announcements, form error and success
   announcements, the waitlist states, the lesson chat log and assessment, the report carousel, the
   orientation stepper and quiz, and the syllabus PDF in Acrobat. Also check browse-mode and
   virtual-cursor focus after a mouse click (the nav nudge relies on the browser's scroll padding
   there), and whether the form summary re-announcing its count is helpful or noisy.
2. **Full manual keyboard pass in Firefox and Safari.** Our keyboard walks ran in Chromium only. Safari's
   default of skipping links on Tab, and Firefox's focus behaviour after content is removed, can differ.
3. **Real zoom and reflow.** Browser zoom at 200% (1.4.4) and 400% on a 1280 px window, OS text-size settings,
   and real phones in portrait and landscape (1.3.4; for example the tutor panel in a 375 px-tall
   landscape window). We used a 320x256 viewport and CSS zoom as proxies.
4. **Windows High Contrast / forced colours** on a real Windows machine. We used Chromium's emulation.
5. **Image and content review.** Whether the alt text and text alternatives are accurate: report charts
   (`role="img"` labels), the plato screenshot, partner logos. Whether the 34 portfolio screenshots should
   stay decorative. Plain-language review of lessons and the report.
6. **PDF.** Open in Adobe Acrobat (Accessibility Checker and Reading Order) and in PAC 2024. Check the
   reading order, the word spacing at line breaks and the figure alt text with a screen reader. veraPDF's machine checks
   pass, but they can't judge whether the reading experience works.
7. **Third-party services.** reCAPTCHA v3 (including what happens when it blocks a person), the plato.courses
   waitlist and login, Slack invite, GitHub, Microsoft Forms, and the 34 external portfolio sites. These
   are outside this repository. Ask vendors for accessibility conformance reports (ACRs/VPATs) where relevant.
8. **Legal applicability and dates.** Whether and how Title II applies to AI Leaders, and the exact
   compliance date, are for counsel.
9. **Speech input** (Dragon, Voice Control) on the orientation stepper and the graduation and finalist cards.
   Accessible names now begin with the visible text, but speech users haven't tried them.
10. **Content checks no automated method covered:**
    - 1.3.3 sensory instructions;
    - 1.4.5 text in images (the plato screenshot);
    - 2.4.6 whether headings and labels are descriptive ("Step 1: …", "Open the form");
    - 3.1.2 language of parts in the lessons and report;
    - 1.2.x, if any lesson links to media the organisation provides.
11. **Flash analysis (2.3.1).** Run PEAT or Harding on recordings of the banner sweep and the orientation animations.
    By inspection nothing flashes, but this wasn't measured.
12. **Changes of context (3.2.1, 3.2.2).** Arrow through the waitlist selects and the orientation radio groups with
    each screen reader, and confirm that neither focus nor the page changes.
13. **Real services and real content.**
    - Real AI tutor replies: length, headings and verbosity in the `role="log"`.
    - The real plato user-fields configuration, which may send field types the stub doesn't.
    - The assessment's failure messages.
    - The confirmation emails the forms send.
14. **Timing (2.2.1).** Whether a reCAPTCHA token can expire while someone fills in an inquiry form,
    and what happens to their input if it does. Also whether any timed message (for example "Copied" for
    about 2 seconds) carries information that isn't available elsewhere.
15. **Consistency between the app and the static orientation page (3.2.3, 3.2.4).** `/orientation/` has its own
    header and navigation; compare the order and naming of shared controls with the app's nav and footer.
16. **Measurement caveats.** The verification rounds blocked the web fonts, intending to measure the
    wider fallback fonts. But Inter and JetBrains Mono are installed on the machine they ran on, so the
    main site was still measured in Inter; `/orientation/` used fallbacks for Figtree and Bricolage
    Grotesque. The real fallback case (fonts that fail to load on a machine without Inter) went
    untested until CI on the draft PR caught the nav overflow above. After that fix, the 320 px reflow
    and text-spacing checks were rerun once on every route with DejaVu Sans forced on all text, and
    all passed. That run is not part of the suite; only the nav tests pin a wide font. Values close
    to a threshold should be rechecked with the real fonts and with a fallback: Inter on the main site
    and the report, and Figtree, Bricolage Grotesque and JetBrains Mono on `/orientation/`.


## How to rerun the checks

```bash
npm ci
npx playwright install chromium   # skip if browsers are preinstalled
npm run test:a11y                 # builds to dist-a11y with stubbed services and runs all checks
```

To regenerate the syllabus PDF after editing the HTML syllabus in
`src/content/report/report.html`:

```bash
npm run build && npm run build:syllabus-pdf
npx playwright test pdf.spec.ts
```

For PDF/UA, run [veraPDF](https://verapdf.org/) with the `ua1` profile. CI does this in the
`pdf-ua` job; locally (Java 17 and Maven):

```bash
mvn -q -f tests/verapdf/pom.xml dependency:copy-dependencies -DoutputDirectory=lib
java -cp 'tests/verapdf/lib/*' org.verapdf.apps.GreenfieldCliWrapper --flavour ua1 --format text public/ai-leaders-cohort-2-syllabus.pdf
```

To type-check the test suite: `npm run typecheck:tests`.
