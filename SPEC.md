# SEO Checklist Tool -- Build Spec for Claude Code

Dec 8, 2026 · \@zubair

**Version 2.1. Scope: on-page content SEO only.** This spec was
rewritten after an SEO review and a product review. v1.0 is a rich paste
editor and a Rank Math-style analyzer for one article at a time.
Technical, trust and live-URL checks stay documented here but are marked
as deferred to v1.1. Any threshold Google contradicts is advisory, not
pass/fail.

## 1. Overview and how to use this spec

We are building a free, browser-only on-page SEO analyzer as good as the
Rank Math or Yoast sidebar, but for any website. The user pastes an
article or a full page's HTML, and the tool returns three things: an SEO
score, a Readability score, and a ranked list of fixes, each with a
reason and the evidence behind it.

**What "effective" means for this tool**

1.  **Accurate input.** It analyses only the main content, not menus,
    sidebars or footers, so word counts and link counts are right.

2.  **Few false alarms.** Every check is tagged by evidence:
    Google-documented, industry best practice, or click-through tip.
    Only the first two can fail a page hard.

3.  **Prioritised output.** The top 5 fixes come first, ordered by
    impact, so the user knows what to do in the next 10 minutes.

4.  **Realistic matching.** Plural and singular forms, word order and
    secondary keywords count, as they do in Rank Math and Yoast.

5.  **Honest about limits.** It never invents data it cannot have, such
    as search volume, backlinks or keyword uniqueness across a site.

**How to use this doc with Claude Code**

1.  Export this doc as Markdown and save it in an empty folder as
    SPEC.md.

2.  Put the v1 prototype seo-checklist-tool.html next to it as a
    reference for the look and the sample page only. v2 rules override
    it.

3.  Open Claude Code in that folder and paste the prompt from section
    12.

4.  Review after every phase and run npm test yourself before saying
    continue.

**Product requirements for v1.0**

v1.0 is an **on-page content SEO** tool for one piece of content at a
time. The user pastes an article, with its images and structure, and
gets an SEO score, a Readability score and the fixes to make. Phases
1--4 can start now; the launch decisions below are needed only before
release.

  -----------------------------------------------------------------------
  In v1.0                               Deferred to v1.1 or later
  ------------------------------------- ---------------------------------
  Paste editor with images and          Live URL panel with PageSpeed
  structure (section 5.1), plus a raw   Insights (section 9) and fetching
  HTML/Markdown source tab              a URL's HTML

  Focus keyword, secondary keywords,    Technical checks (7.6), trust and
  related terms, SEO title, meta        freshness checks (7.7)
  description, URL slug, content type,  
  pillar mode                           

  Check groups 7.1--7.5, 7.8 and 7.9,   Image width/height, lazy-loading
  except the deferred image checks      and format checks
  noted under 7.5                       

  SEO and Readability scores, Fix these Social (Open Graph) preview
  first, desktop and mobile search      
  previews                              

  Copy report, download JSON, keyword   Accounts, saved projects, AI
  history, draft autosave               suggestions, other UI languages
  -----------------------------------------------------------------------

**Target users**

-   **Bloggers on Blogger, Wix, Shopify, Squarespace or custom sites**
    who don't have Rank Math or Yoast.

-   **Freelance writers and agencies** who write in Google Docs or Word
    and want to prove a score to their client before delivering.

-   **Beginners** who need plain-English fixes, not SEO jargon.

**User stories (each is an acceptance test in section 11)**

1.  As a writer, I paste a Google Doc with headings, lists, links and
    images, and the editor keeps them, so the score reflects my real
    article.

2.  As a writer, I type my focus keyword and see where it's missing
    within 1 second.

3.  As a writer, I edit inside the editor and both scores update as I
    type, so I can keep fixing until they're green.

4.  As a freelancer, I copy the report or download it as JSON to send to
    my client.

5.  As a user, I close the tab by mistake and my draft and inputs are
    still there when I come back on the same device.

6.  As a mobile user, I can paste, read the report and see the fixes on
    a 375 px screen.

7.  As a cautious user, I'm told clearly that my content never leaves my
    browser.

**Success metrics (first 90 days after launch)**

  -----------------------------------------------------------------------
  Metric                    Target                How it's measured
  ------------------------- --------------------- -----------------------
  Visitors who paste        ≥ 60%                 Cookie-less analytics
  content and get a report                        event analyze ÷ page
                                                  views

  Re-analyses per session   Median ≥ 3            analyze events per
  (they edit and improve)                         session

  Report copied or exported ≥ 15% of sessions     copy_report,
                            with a report         export_json events

  Agreement with Rank Math  ≥ 90% of shared tests Calibration suite
                                                  (section 11)

  Time from paste to        ≤ 500 ms on a         Playwright timing +
  report, 3,000 words       mid-range phone       manual check

  "Report a wrong result"   Reviewed weekly;      Feedback link
  submissions               every confirmed false 
                            alarm fixed in the    
                            next release          
  -----------------------------------------------------------------------

The analytics are cookie-less (Cloudflare Web Analytics or Plausible),
only in the hosted build, and only send event names: never content,
keywords or URLs. The offline file has no analytics.

**Launch decisions (not blockers for building)**

  ------------------------------------------------------------------------
  Decision               Default if nobody decides           Needed by
  ---------------------- ----------------------------------- -------------
  Product name and       "Free SEO Content Checker" on a     End of phase
  domain                 .com you own                        4

  Ad placement           AdSense below the report only,      Launch
                         never between the editor and the    
                         score; no ads in the offline file   

  Legal pages            Privacy policy (content stays in    Launch
                         the browser; localStorage use;      
                         analytics events listed) and terms  
                         of use (AdSense needs both)         

  Feedback channel       "Report a wrong result" link to a   End of phase
                         Google Form that pre-fills the      5
                         check ID                            

  Interface language     English only in v1.0; Urdu          --
                         interface later                     
  ------------------------------------------------------------------------

## 2. Expert review of v1

v1 had three kinds of problems. Some rules were wrong compared with
Google's own documentation. Some checks that Rank Math users expect were
missing. And the pasted HTML was analysed as a whole page, so menus and
footers inflated word and link counts.

**Misformulated in v1 (corrected in v2)**

  ------------------------------------------------------------------------
  v1 rule         Problem                  v2 fix
  --------------- ------------------------ -------------------------------
  Word count      Google says content      Word-count targets depend on
  fails under 150 length alone doesn't     content type (post, pillar,
  and passes at   matter for ranking and   product, landing, news). This
  300             there is no magic word   check is advisory and has a low
                  count. Rank Math scores  weight
                  length in bands from 600 
                  to 2,500+                

  Keyword density Google doesn't use       Fail only when the keyword
  pass band       density. Repetition only never appears or density is
  0.5--2.5%,      matters as keyword       over 3% (stuffing). Rank Math's
  "bad" below     stuffing                 1--1.5% sweet spot is shown as
  0.5%                                     a tip, not a requirement

  Title judged by Google sets no length    Measure pixel width with canvas
  character count limit; it truncates by   (Arial 20 px, about 580 px on
  (30--60)        display width            desktop). Show both desktop and
                                           mobile previews

  Meta            Google sets no limit;    Missing description =
  description     the snippet is cut to    important. Length is judged by
  "bad" under 70  fit the device           pixel width (about 920 px on
  characters                               desktop) and is advisory

  Skipped heading Google says heading      Moved to an Accessibility group
  levels treated  order doesn't matter for with a low weight
  as an SEO       Search                   
  warning                                  

  Keyword matched Rank Math and Yoast      Three match levels: exact
  only as the     accept singular/plural   phrase, word forms (stemming),
  exact phrase    forms, and Yoast accepts all words in one sentence
                  any word order           

  Keyword in      Rank Math checks the     Keyword in the first 10% of
  first paragraph first 10% of the content words (or the first 300 words
                                           for short posts)

  Title           Rank Math uses the first First 50% of the title
  "beginning" =   50%                      
  first 30%                                

  Flesch score    The formula is           Detect the language. Run
  applied to      English-only; it gives   English-only checks only on
  every language  nonsense for Urdu, Hindi English text; use
                  or Arabic                language-neutral checks for the
                                           rest

  Whole pasted    Menus, sidebars and      Extract the main content first
  page analysed   footers count as content (Mozilla Readability, or
                  and links                \<main\>/\<article\>)

  One score       Rank Math and Yoast      An SEO score and a Readability
  mixing          separate SEO from        score, plus Technical and
  everything      readability              Accessibility counts

  PageSpeed panel INP replaced FID as a    Show field LCP, INP and CLS
  showed TBT/FCP  Core Web Vital in March  with Google's thresholds, and
  lab values only 2024, and INP is only    lab metrics separately
                  available from real-user 
                  (field) data             
  ------------------------------------------------------------------------

**Missing in v1 (added in v2)**

-   **From Rank Math:** full URL length ≤ 75 characters, at least one
    dofollow external link, number in title, power word in title, title
    sentiment, table of contents, media count (4+ for full marks), short
    paragraphs (≤ 120 words), secondary keywords (up to 5) and a
    pillar-content mode.

-   **From Lighthouse:** generic link text ("click here", "here", "read
    more"), crawlable links, a valid hreflang, and a canonical that is
    an absolute URL.

-   **Rich results and trust (E-E-A-T):** Article schema fields
    (headline, image, datePublished, dateModified, author), a visible
    author and date, and Open Graph completeness.

-   **Images:** width and height set (avoids layout shift), lazy loading
    below the fold, modern formats (WebP/AVIF), alt text under 125
    characters, and descriptive file names.

-   **Answer readiness (featured snippets and AI Overviews):**
    question-style subheadings, a 40--60 word direct answer near the
    top, and lists or tables. These are tagged as heuristics.

-   **Topic coverage (a free alternative to Content AI):** the user
    pastes related terms or competitor headings, and the tool reports
    which ones the content covers.

-   **A "Fix these first" list:** the 5 most important failures, sorted
    by tier and weight.

**Rank Math tests we deliberately can't copy**

-   *Focus keyword not used before:* it needs the site's database. v2
    keeps a local history in the browser and labels it "on this device
    only".

-   *Use Content AI:* proprietary. Replaced by the topic coverage check
    above.

## 3. Open-source building blocks and the build decision

**Decision: write our own rule engine under the MIT licence, built on
small MIT/Apache libraries. Use Rank Math and Yoast as references for
which tests to run, not as code to copy.** We can build everything in
section 7 this way, and the site's code stays ours.

  -----------------------------------------------------------------------------------------------------------------------------------------------------------------------
  Project                                                                   What it gives us        Licence and catch Use it?
  ------------------------------------------------------------------------- ----------------------- ----------------- ---------------------------------------------------
  [Rank Math                                                                The JavaScript library  No licence file   Reference only: the test list and thresholds ([Rank
  content-analyzer](https://github.com/rankmath/content-analyzer)           behind the sidebar you  in the repo; it   Math
                                                                            copied                  ships inside the  KB](https://rankmath.com/kb/score-100-in-tests/))
                                                                                                    GPL Rank Math     
                                                                                                    plugin. It is not 
                                                                                                    on npm and is     
                                                                                                    wired to          
                                                                                                    WordPress hooks   
                                                                                                    (wp.hooks)        

  [YoastSEO.js](https://www.npmjs.com/package/yoastseo) (npm i yoastseo)    The most complete       GPL-3.0: our      Plan B, only if multi-language readability becomes
                                                                            content analysis: word  whole front-end   the top priority
                                                                            forms and transition    would have to be  
                                                                            words for many          published under   
                                                                            languages, readability  GPL-3. Large      
                                                                            in several languages    bundle; runs in a 
                                                                                                    web worker        

  [syllable](https://www.npmjs.com/package/syllable),                       Syllable counting       MIT, tiny, ES     **Yes**
  [flesch](https://github.com/words/flesch),                                (better than our        modules           
  [stemmer](https://www.npmjs.com/package/stemmer) (wooorm/words)           heuristic), the Flesch                    
                                                                            formula, Porter                           
                                                                            stemming for word forms                   

  [retext-readability](https://www.npmjs.com/package/retext-readability),   Sentence parsing and 7  MIT               Optional (phase 5), if our own sentence splitter
  retext-passive, retext-english                                            readability formulas in                   proves weak
                                                                            one place                                 

  [Mozilla Readability](https://github.com/mozilla/readability)             Firefox Reader View's   Apache-2.0, works **Yes**
  (@mozilla/readability)                                                    main-content            on a DOMParser    
                                                                            extraction: drops nav,  document          
                                                                            ads and footers                           

  [Google                                                                   Google's own SEO,       Free API; a key   **Yes**, for the live-URL panel
  Lighthouse](https://developer.chrome.com/docs/lighthouse/overview) via    performance and         raises the quota  
  the PageSpeed Insights API                                                accessibility audits                      
                                                                            plus real-user Core Web                   
                                                                            Vitals                                    

  [SEOnaut](https://github.com/StJudeWasHere/seonaut)                       A self-hosted crawler   MIT; Go + MySQL   Roadmap only
                                                                            for whole sites         on a server       
  -----------------------------------------------------------------------------------------------------------------------------------------------------------------------

**Why not just embed YoastSEO.js?** It would give 80% of the content
checks quickly. But GPL-3 applies to the whole page, the bundle is heavy
for an offline single file, and its scoring is Yoast's, not tuned to
Rank Math users (your audience). Our own engine is about 1,500 lines
with the libraries above, and every rule stays testable and adjustable.

**Licence hygiene for Claude Code:** don't copy any code from Rank Math
or Yoast. Write the power-word, sentiment and transition-word lists
fresh (about 150 to 300 words each) instead of copying them from either
plugin.

## 4. Architecture, stack and project structure

The analysis is a pure pipeline: raw input goes in, an Analysis object
comes out, and the UI only renders it. The pipeline runs in a Web Worker
so typing never lags, even on 5,000-word posts.

![analysis pipeline · 6 steps plus the live-URL
path](media/image1.png){width="6.0in" height="3.3571423884514435in"}

analysis pipeline · 6 steps plus the live-URL path

Steps 1--5 are pure functions in the worker and are unit-tested without
a browser. The live-URL path is separate and adds its results to the
same report.

**Stack and constraints**

-   Plain HTML, CSS and JavaScript (ES modules). No framework. Vite +
    vite-plugin-singlefile builds one self-contained dist/index.html
    that works offline when opened by double-click.

-   Runtime libraries are bundled, never loaded from a CDN:
    \@mozilla/readability, syllable, flesch, stemmer. The editor adds
    Tiptap (core, StarterKit, Link, Image and Table extensions; all
    MIT). Target under 250 KB gzipped.

-   Analysis code is pure functions with no DOM rendering, unit-tested
    in Node (Vitest + jsdom). The worker receives {raw, inputs} and
    returns the Analysis object.

-   Pasted HTML is parsed with DOMParser, which is inert (no scripts
    run, no images load). Output is built only with
    createElement/textContent.

-   Canvas text measurement for pixel widths runs on the main thread, or
    OffscreenCanvas inside the worker.

-   Browsers: the latest Chrome, Edge, Firefox and Safari.

-   Tooling: ESLint (ban innerHTML/eval), Prettier, Vitest, Playwright.

**Folder structure**

seo-checklist-tool/\
├── SPEC.md\
├── index.html\
├── src/\
│ ├── main.js \# inputs, debounce, worker messaging\
│ ├── worker.js \# runs analyze() off the main thread\
│ ├── analyze.js \# analyze(raw, inputs) → Analysis\
│ ├── parse/ \# detect.js, markdown.js, mainContent.js, extract.js\
│ ├── lang/ \# detect.js, en/ (stopwords, transitions, power,
sentiment)\
│ ├── text/ \# words.js, sentences.js, keyword.js
(exact/forms/sentence), pixels.js\
│ ├── checks/ \# one file per group in section 7 + registry.js\
│ ├── score.js \# section 8\
│ ├── presets.js \# content-type targets (section 5)\
│ ├── history.js \# local keyword history (localStorage)\
│ ├── editor/ \# Tiptap setup, paste fixes, video node, highlights
(5.1)\
│ ├── report/ \# render.js, preview.js, copy.js, exportJson.js\
│ └── lighthouse/psi.js \# section 9\
├── tests/ unit/ fixtures/ e2e/ calibration/\
└── public/ \# favicon, og-image.png, robots.txt, sitemap.xml

**Check registry.** Each check is a plain object, so adding a check
never touches the UI:

/\*\* \@typedef {{\
\* id: string, // \'kw-in-title\'\
\* group: string, // \'Basic SEO\'\
\* score: \'seo\'\|\'readability\'\|\'technical\'\|\'a11y\',\
\* tier: \'critical\'\|\'important\'\|\'recommended\'\|\'tip\',\
\* evidence: \'google\'\|\'best-practice\'\|\'ctr-heuristic\',\
\* appliesTo?: (a: Analysis) =\> boolean, // otherwise \'skip\'\
\* run: (a: Analysis) =\> { status: \'good\'\|\'warn\'\|\'bad\', msg:
string, tip?: string, value?: number }\
\* }} CheckDef \*/

## 5. User interface

The layout is the v1 prototype's: the editor and inputs on the left and
the report on the right (the Live URL panel comes in v1.1). Columns
stack under 900 px. v2 adds the inputs and report parts below.

**Inputs**

  -----------------------------------------------------------------------
  Field                       Notes
  --------------------------- -------------------------------------------
  Content type                Select: Blog post (default), Pillar /
                              guide, Product page, Landing page, News
                              article. Sets the targets in the table
                              below

  Pillar content              Checkbox (like Rank Math). Raises the
                              word-count target and requires a table of
                              contents

  Focus keyword               Required for keyword checks

  Secondary keywords          Up to 4, comma-separated. Checked for "in
                              content", "in subheadings" and density
                              only; they never lower the score (Rank Math
                              behaviour)

  Related terms               Optional textarea, one per line: entities,
                              People Also Ask questions or competitor
                              H2s. Drives the Topic coverage check

  Benchmark word count        Optional number: the average length of the
                              top 3 results, if the user knows it. When
                              given, it replaces the preset target

  SEO title, Meta description Optional overrides of the pasted HTML. Live
                              pixel-width bars (green, amber or red)
                              instead of character counters

  Page URL                    Full URL (needed for full-URL length and
                              internal-link detection)

  Content                     Rich paste editor with an HTML source tab
                              (section 5.1)

  Language                    Auto-detected and shown as "Detected:
                              English", with an override select
  -----------------------------------------------------------------------

**Content-type targets** (presets.js)

  -----------------------------------------------------------------------------
  Type         Good word count        Paragraph max Media   Title-readability
                                                    for     checks
                                                    full    
                                                    marks   
  ------------ ---------------------- ------------- ------- -------------------
  Blog post    1,000+ (warn 600--999) 120 words     4       On

  Pillar /     2,000+ (warn           120 words     6       On
  guide        1,200--1,999) and a                          
               table of contents                            

  Product page 200+                   80 words      3       Off

  Landing page 400+                   80 words      2       Number in title off

  News article 400+                   80 words      1       Number in title off
  -----------------------------------------------------------------------------

**Report**

1.  Two score rings: **SEO** and **Readability** (0--100). Colours
    follow Rank Math: 81+ green, 51--80 amber, 50 or less red. Under
    them, a small counter for Accessibility tips.

2.  **Fix these first:** up to 5 failed checks, sorted by tier and then
    weight (section 8). Each one links to its item below.

3.  Stats: words, reading time, sentences, paragraphs, headings,
    internal and external links, media, keyword uses, density and
    detected language.

4.  **Search previews:** tabs for Desktop and Mobile. The title is cut
    at about 580 px (desktop) or 2 lines (mobile), and the description
    at about 920 px / about 680 px, both measured with canvas in Arial
    (title 20 px, description 14 px). Show the date when the page has
    datePublished.

5.  Groups (section 7) with headers like Rank Math's: "Basic SEO -- All
    good" or "Additional -- 2 errors". Each item shows its icon, label,
    message and evidence badge (Google, Best practice, CTR tip). Failed
    items also show the fix and a "Why it matters" link to the source.

6.  Filters: Problems only (default) / All. Export: **Copy report**
    (text) and **Download JSON**.

7.  Keyword history: "You analysed this keyword before on this device on
    3 Dec", with a link to clear the history.

### 5.1 Content editor: paste with images and structure

The Content field is a rich-text editor, not a textarea. Whatever the
user pastes from Google Docs, Word, WordPress, Notion, Medium or a web
page keeps its headings, lists, links, tables and images, and loses
everything else. The analyzer reads the editor's clean document
directly, so what the user sees is exactly what is scored.

**Technology:** [Tiptap](https://tiptap.dev) (MIT, built on ProseMirror)
with StarterKit (headings H1--H6, paragraphs, lists, blockquote, code
block, horizontal rule, bold, italic, undo) plus the open-source Link,
Image and Table extensions and one custom videoEmbed node. ProseMirror's
schema enforces the allow-list on every paste, which hand-written
contenteditable code does not do reliably.

**Allowed content (everything else is dropped)**

  -----------------------------------------------------------------------
  Kept                              Attributes kept
  --------------------------------- -------------------------------------
  h1--h6, p, ul, ol, li,            id on headings (for table-of-contents
  blockquote, pre/code, hr, br      links)

  strong/b, em/i                    --

  a                                 href (http, https, mailto, tel,
                                    relative, #anchor; javascript:
                                    dropped), rel, target

  img                               src (http, https, data:image/\* up to
                                    2 MB, blob:), alt, title, width,
                                    height

  table, thead, tbody, tr, th, td   colspan, rowspan

  YouTube, Vimeo and \<video\>      Stored as a videoEmbed node
                                    (provider + URL), shown as a card,
                                    never as a live iframe. Counts as
                                    media

  Table-of-contents block           A wrapper whose class or id matches
                                    \`toc
  -----------------------------------------------------------------------

Dropped: style and class attributes (except the TOC hint), script,
style, iframe (other than video), forms, event handlers, comments and
empty spans.

**Source-specific paste fixes**

  ---------------------------------------------------------------------------------
  Source       Problem                           Fix
  ------------ --------------------------------- ----------------------------------
  Google Docs  The whole paste is wrapped in \<b Unwrap that element before parsing
               id=\"docs-internal-guid-...\"     
               style=\"font-weight:normal\"\>,   
               so everything would turn bold     

  Google Docs  Styled "Title" text arrives as a  If there is no H1 and the first
               large paragraph, not an H1        block's font size is ≥ 20 pt, show
                                                 "Make this your H1?" (one click)

  Google Docs  Images point to temporary         Keep them; if one fails to load,
               googleusercontent.com URLs that   show a placeholder with the alt
               may not load later                text. It still counts as an image

  Microsoft    mso-\* styles, \<o:p\> tags,      Strip the Office markup; rebuild
  Word         conditional comments, and lists   ul/ol from mso-list levels and
               sent as paragraphs with mso-list  bullet characters

  Microsoft    Images arrive as file:// paths    Placeholder card "Image from Word:
  Word         the browser can't show            re-insert to preview"; still
  (desktop)                                      counted, with alt text kept

  Web pages /  Wrapper divs, spans, classes,     Sanitise to the allow-list. In the
  WordPress    share buttons and "Related posts" Source tab, a full page goes
                                                 through main-content extraction
                                                 (section 6.2)

  Plain text   No HTML on the clipboard          If it contains Markdown syntax (#,
  or Markdown                                    -, \[x\](y), \![a\](b)), convert
                                                 it; otherwise split paragraphs on
                                                 blank lines

  Screenshot   Only image data                   Insert as an image with file name
  or image                                       pasted-image-N.png and empty alt;
  file (paste                                    open the alt-text popover at once
  or drag)                                       
  ---------------------------------------------------------------------------------

**Editor features**

-   Small toolbar: Paragraph, H1, H2, H3, Bold, Italic, Bulleted list,
    Numbered list, Link, Undo/Redo and "Clear formatting".

-   Click an image to edit its alt text in a popover. The file name and
    "Alt text missing" status are shown there.

-   Tabs: **Editor** and **HTML source**. Editing the source re-imports
    it through the same sanitiser. A full page pasted into Source fills
    SEO title, meta description and URL if those fields are empty.

-   **Show me where (should-have):** clicking a failed check highlights
    the matching place in the editor: the long paragraph, the image
    without alt, the generic link, the long section. This uses
    ProseMirror decorations, not changes to the content.

-   Live word count under the editor. Limits: 50,000 words or 10 MB;
    above that, warn and analyse the first 50,000 words.

-   **Autosave:** the document and all inputs are saved to localStorage
    2 s after each change and restored on load, with "Start new" to
    clear them. Pasted image data is saved only if it fits; otherwise
    save the text and show "Images weren't saved".

**How the analyzer uses it:** 300 ms after each change, the editor's
getHTML() goes to the worker. The editor document **is** the content
view: no main-content extraction runs, because the user pasted only the
article. The title, meta description and URL come from their input
fields.

**Privacy note:** showing a pasted image from a web URL makes the
browser request it from that site. That is expected and is mentioned in
the privacy policy. Offline, such images show as placeholders and are
still analysed.

**Acceptance tests (Playwright, simulated paste with DataTransfer)**

Before phase 4, the PM records real clipboard HTML from 6 sources into
tests/fixtures/paste/, using a small helper page
tools/clipboard-capture.html that shows and saves
clipboardData.getData(\'text/html\'). The sources are Google Docs, Word
desktop, Word online, a WordPress post viewed in the browser, Notion and
Medium. Each fixture has an expected.json.

  -----------------------------------------------------------------------
  Fixture                           Must hold after paste
  --------------------------------- -------------------------------------
  Every source                      The same count of H1--H3, lists, list
                                    items, links and images as
                                    expected.json; alt texts kept; no
                                    style or class left; no element is
                                    bold unless it was bold in the source

  Google Docs                       No docs-internal-guid wrapper;
                                    headings at the right levels

  Word desktop                      Lists rebuilt as ul/ol; file://
                                    images shown as placeholders and
                                    counted

  Screenshot paste                  One image, empty alt, popover open,
                                    the image-alt check fails until alt
                                    is typed

  Malicious HTML (onerror,          Nothing runs; the link has no href;
  javascript: link, \<script\>)     the script is gone

  10,000-word paste                 Editor stays responsive; the report
                                    updates within 1 s
  -----------------------------------------------------------------------

## 6. Parsing, main content and language rules

The tool builds two views of the page. The **page view** is the whole
parsed document, used for head tags and technical checks. The **content
view** is the main content only, used for every content, keyword and
readability check. Getting this split right matters more than any single
check.

**6.1 Detect the input**

-   HTML if it contains a block or inline HTML tag (as in v1). It is a
    full page if it also has \<head\>, \<title\>, \<meta\> or a doctype.

-   Otherwise it is Markdown/plain text. Build the document with
    createHTMLDocument + createElement (headings #, lists -/1.,
    \[link\](url), \![alt\](src), tables written with \|).

**6.2 Main-content extraction (full pages only)**

1.  If there is exactly one \<article\>, or a \<main\> / \[role=main\],
    use it.

2.  Otherwise run new Readability(doc.cloneNode(true)).parse() and use
    its content if it holds at least 60% of the page's paragraph words.

3.  Otherwise fall back to the body with header, nav, footer, aside,
    form, \[role=navigation\], \[role=banner\], \[role=contentinfo\] and
    elements whose class or id matches
    /(sidebar\|menu\|comment\|related\|share\|breadcrumb\|cookie\|newsletter)/i
    removed.

4.  Show "Analysing main content: 1,197 words (from \<article\>)", with
    a toggle to analyse the whole page instead.

5.  The H1 can sit outside \<article\>: take headings from the page view
    if the content view has no H1.

**6.3 Language**

-   Order: language override → \<html lang\> → script detection (share
    of letters in Latin, Arabic/Urdu, Devanagari and other ranges) →
    English stopword ratio (≥ 8% of words = English).

-   English-only checks (Flesch, passive voice, transition words, power
    words, sentiment, word-form matching) run only for en. For other
    languages they show as skipped: "Not available for Urdu yet". They
    are never failed.

-   Language-neutral checks (sentence length, paragraph length,
    subheadings, keyword placement, links, media, technical) run for
    every language. For Urdu, Arabic and Persian, use ۔ ؟ and . as
    sentence ends.

**6.4 Text model**

-   words: Unicode \[\\p{L}\\p{N}\]\[\\p{L}\\p{N}\''-\]\*. Ignore text
    in pre, code, script, style and table-of-contents lists.

-   sentences: split prose blocks after . ! ? ؟ ۔ followed by
    whitespace. Don't split after common abbreviations (e.g., i.e., Mr.,
    Dr., vs., etc.) or decimals.

-   syllables: the syllable package. flesch: the flesch package (English
    only).

-   paragraphs: \<p\> elements (and list items for density), skipping
    empty ones and paragraphs that only hold an image.

-   sections: word counts between consecutive H2--H6.

**6.5 Keyword matching (three levels)**

  -------------------------------------------------------------------------
  Level      Rule                                  Used for
  ---------- ------------------------------------- ------------------------
  Exact      Case-insensitive phrase, flexible     Title, URL, meta
             whitespace, Unicode word boundaries   description (where an
                                                   exact match helps
                                                   bolding in results)

  Forms      Every keyword word matches the stem   Content, first 10%,
             of a content word in the same order,  subheadings, alt text,
             allowing up to 1 stopword between     density
             them ("best running shoe" matches     
             "best running shoes" and "best shoes  
             for running" does not)                

  Sentence   All non-stopword keyword words appear Yoast-style "keyphrase
             in one sentence in any order          distribution" tip only
  -------------------------------------------------------------------------

For non-English text, the Forms level falls back to Exact plus a
trailing-letter tolerance of 2 characters (covers most plural suffixes).

**6.6 Positions**

-   *First 10%:* the first max(10% of words, min(300, total)) words of
    the content view (Rank Math's rule).

-   *Title beginning:* the match starts within the first 50% of the
    title's characters.

-   *Full URL length:* protocol + host + path, without query or
    fragment.

## 7. Checks catalogue v2

The catalogue has 63 checks in 9 groups; v1.0 builds 45 of them. Groups
7.6 and 7.7 and three image checks in 7.5 are documented for v1.1 and
must not be built yet. The first four groups use Rank Math's names so
its users feel at home. **Tier** sets the weight (section 8).
**Evidence** sets the badge: *Google* = in Google's documentation or
Lighthouse, *BP* = established best practice, *CTR* = click-through
heuristic. Unless stated, keyword checks use the Forms level (section
6.5) and the content view. With no focus keyword, every keyword check is
skipped with the line "Add a focus keyword".

**7.1 Basic SEO** (SEO score)

  --------------------------------------------------------------------------------------------------
  ID               Check          Good          Warn          Bad           Tier          Evidence
  ---------------- -------------- ------------- ------------- ------------- ------------- ----------
  title-present    SEO title      Present       --            Missing or    Critical      Google
                   exists                                     empty                       

  kw-in-title      Focus keyword  Found         --            Not found     Critical      BP
                   in SEO title                                                           

  meta-present     Meta           Present       --            Missing       Important     Google
                   description                                (Google                     
                   exists                                     writes its                  
                                                              own)                        

  kw-in-meta       Focus keyword  Found (Exact  --            Not found     Important     BP
                   in meta        or Forms)                                               
                   description                                                            

  kw-in-url        Focus keyword  All keyword   Some          None          Important     BP
                   in the URL     words (minus                                            
                   slug           stopwords)                                              
                                  are in the                                              
                                  slug                                                    

  kw-first-10      Keyword in the Found         --            Not found     Important     BP
                   first 10% of                                                           
                   content                                                                

  kw-in-content    Keyword(s) in  Focus keyword A secondary   Focus keyword Critical      BP
                   the content    found; every  keyword is    missing                     
                                  secondary     missing (name                             
                                  found         it)                                       

  content-length   Length against ≥ target      Between the   Below the     Recommended   BP
                   the            (benchmark: ≥ lower bound   lower bound                 (message
                   content-type   90%)          and the       (benchmark:                 says
                   target or                    target        \< 60%)                     Google has
                   benchmark                    (benchmark:                               no fixed
                                                60--89%)                                  word
                                                                                          count)

  h1               One H1         Exactly 1     2+            None          Important     BP
  --------------------------------------------------------------------------------------------------

**7.2 Additional** (SEO score)

  -------------------------------------------------------------------------------------------------
  ID                  Check        Good          Warn        Bad          Tier          Evidence
  ------------------- ------------ ------------- ----------- ------------ ------------- -----------
  kw-in-subheadings   Keyword in   In 1 to 75%   In none, or --           Recommended   BP
                      H2--H4       of            in over 75%                            
                                   subheadings   (overuse)                              

  kw-in-alt           Keyword in   Found         Not found   -- (skip if  Recommended   BP
                      at least one                           no images)                 
                      image's alt                                                       

  kw-density          Keyword      0.5--2.5%;    Under 0.5%, 0 uses, or   Recommended   Google
                      density      tip "Rank     or 2.5--3%  over 3%                    (spam
                      (uses ÷      Math gives                (stuffing)                 policy) for
                      words)       full marks at                                        Bad, BP
                                   1--1.5%"                                             otherwise

  url-length          Full URL     ≤ 75 chars    76--115     Over 115     Recommended   BP
                      length                                                            

  internal-links      Internal     ≥ 2 (≥ 1      1           0            Important     Google
                      links in the under 600                                            
                      content view words)                                               

  external-links      External     ≥ 1           0           --           Recommended   BP
                      links                                                             

  dofollow-external   At least one Found         All are     -- (skip if  Tip           BP
                      external                   nofollow    no external                
                      link without                           links)                     
                      nofollow,                                                         
                      sponsored or                                                      
                      ugc                                                               

  topic-coverage      Related      ≥ 70%; list   40--69%     Under 40%    Important     BP
                      terms        any missing                                          
                      covered                                                           
                      (only when                                                        
                      terms are                                                         
                      given)                                                            

  kw-history          Keyword not  New           Analysed    --           Tip           BP (label
                      analysed                   before                                 "this
                      before on                  (show the                              device
                      this device                date)                                  only")
  -------------------------------------------------------------------------------------------------

**7.3 Title readability** (SEO score; skipped for product pages where
noted in section 5)

  ------------------------------------------------------------------------------------------------
  ID                 Check             Good       Warn          Bad   Tier          Evidence
  ------------------ ----------------- ---------- ------------- ----- ------------- --------------
  kw-title-start     Keyword in the    Yes        Later in the  --    Recommended   BP
                     first 50% of the             title                             
                     title                                                          

  title-width        Title display     285--580   Under 285 px  --    Recommended   Google
                     width             px         (short) or                        (truncation)
                                                  over 580 px                       
                                                  (truncated;                       
                                                  show where it                     
                                                  cuts)                             

  title-stale-year   No outdated year  No year,   Contains an   --    Recommended   Google
                     in the title      or the     earlier year                      (title-link
                                       current                                      guidance)
                                       year                                         

  number-in-title    Contains a number Yes        No            --    Tip           CTR

  power-word         Contains a power  Yes        No            --    Tip           CTR
                     word (our own                                                  
                     list of about                                                  
                     200, e.g. proven,                                              
                     ultimate, easy,                                                
                     free, secret)                                                  

  title-sentiment    Clearly positive  Score ≠ 0  Neutral       --    Tip           CTR
                     or negative (our                                               
                     own small                                                      
                     lexicon; English                                               
                     only)                                                          

  meta-width         Meta description  400--920   Under 400 px, --    Recommended   Google
                     display width     px         or over 920                       (truncation)
                                                  px                                
                                                  (truncated)                       
  ------------------------------------------------------------------------------------------------

**7.4 Content readability** (Readability score)

  -----------------------------------------------------------------------------------------------------
  ID                        Check            Good      Warn      Bad           Tier          Evidence
  ------------------------- ---------------- --------- --------- ------------- ------------- ----------
  toc                       Table of         Found     Missing   Missing in    Recommended   BP
                            contents (3+               on        pillar mode   (Important in 
                            in-page links to           content                 pillar mode)  
                            heading ids, or            over                                  
                            a TOC class such           1,500                                 
                            as toc, ez-toc,            words                                 
                            rank-math-toc,                                                   
                            lwptoc)                                                          

  short-paragraphs          No paragraph     None over 1--2 over 3+ over       Important     BP
                            over the preset            (name the                             
                            maximum                    first)                                

  media                     Images and       ≥ preset  1 to      0 in text     Recommended   BP
                            videos (img,     count     below the over 300                    
                            video,                     preset    words                       
                            YouTube/Vimeo                                                    
                            iframes)                                                         

  subheading-distribution   Subheading at    No        A section No            Important     BP
                            least every 300  section   over 300  subheadings                 
                            words            over 300  words     in text over                
                                             words     (name it) 300 words                   

  sentence-length           Share of         ≤ 25%     26--35%   Over 35%      Recommended   BP
                            sentences over                                                   
                            20 words                                                         

  flesch                    Flesch reading   ≥ 60      30--59    Under 30      Recommended   BP
                            ease (English                                                    
                            only)                                                            

  passive-voice             Passive          ≤ 10%     11--15%   Over 15%      Tip           BP
                            sentences                                                        
                            (English only)                                                   

  transition-words          Sentences with a ≥ 30%     20--29%   Under 20%     Tip           BP
                            transition word                                                  
                            (English only)                                                   

  sentence-starts           Consecutive      Longest   Run of 3+ --            Tip           BP
                            sentences        run under                                       
                            starting with    3                                               
                            the same word                                                    

  lists                     Lists or tables  Present   None      --            Tip           BP
                            in text over 500                                                 
                            words                                                            
  -----------------------------------------------------------------------------------------------------

**7.5 Links and media quality** (SEO score)

  ------------------------------------------------------------------------------------------------------
  ID                 Check                Good      Warn          Bad       Tier          Evidence
  ------------------ -------------------- --------- ------------- --------- ------------- --------------
  crawlable-links    Links have a real    All       --            Any       Important     Google
                     href (not empty, \#                          (count                  (Lighthouse)
                     or javascript:)                              them)                   

  link-text          Descriptive link     None      Any generic   --        Recommended   Google
                     text (flag: click    generic   or empty                              (Lighthouse)
                     here, click this,              (list up to                           
                     here, this, go,                5)                                    
                     start, more, read                                                    
                     more, learn more)                                                    

  image-alt          Images have alt text All       --            Any       Important     Google
                     (empty alt=\"\" is                           missing                 
                     fine for decorative                                                  
                     images marked                                                        
                     role=presentation)                                                   

  alt-length         Alt text ≤ 125       All       Any longer    --        Tip           BP
                     characters                                                           

  image-dimensions   width and height set All       Any missing   --        Recommended   Google (CLS)
                     (prevents layout                                                     
                     shift)                                                               

  lazy-loading       First image not      Yes       First image   --        Tip           Google
                     lazy; images after             lazy (hurts                           (web.dev)
                     the 2nd use                    LCP), or 3+                           
                     loading=\"lazy\"               later images                          
                                                    not lazy                              

  image-format       WebP, AVIF or SVG    All       Any           --        Tip           BP
                                                    JPG/PNG/GIF                           

  image-filename     Descriptive file     All       Any flagged   --        Tip           Google
                     names (flag                                                          
                     IMG_1234, DSC,                                                       
                     image1, screenshot,                                                  
                     hashes)                                                              
  ------------------------------------------------------------------------------------------------------

**Deferred to v1.1 (don't build in v1.0):** image-dimensions,
lazy-loading and image-format. Pasted content loses these attributes, so
the results would be unreliable until the tool can read a live page.

**7.6 Technical** (deferred to v1.1; don't build in v1.0. It needs the
page's full HTML, which comes with the Live URL feature)

  -----------------------------------------------------------------------------------------------------------------------------------
  ID                    Check                             Good                 Warn             Bad          Tier          Evidence
  --------------------- --------------------------------- -------------------- ---------------- ------------ ------------- ----------
  indexable             No noindex in meta robots or      Indexable            nofollow present noindex      Critical      Google
                        googlebot                                                               present                    

  viewport              Mobile viewport meta              Present with         Present but      Missing      Critical      Google
                                                          width=device-width   fixed width                                 

  canonical             Canonical link                    Exactly one,         Relative URL, or More than    Important     Google
                                                          absolute URL         different from   one                        
                                                                               the page URL                                
                                                                               (show both)                                 

  duplicate-head-tags   One \<title\> and one meta        Yes                  --               Duplicates   Important     Google
                        description                                                                                        

  hreflang              hreflang alternates (only when    Valid codes,         Missing          Invalid code Recommended   Google
                        present)                          absolute URLs, a     self-reference   or relative                
                                                          self-reference and   or x-default     URL                        
                                                          x-default                                                        

  schema-valid          JSON-LD parses; list every \@type Valid                None found       Invalid JSON Recommended   Google
                        (including \@graph)                                                                                

  schema-article        Article/BlogPosting/NewsArticle   All present          Any missing      -- (skip if  Recommended   Google
                        has headline, image,                                   (list them)      no Article                 (rich
                        datePublished, author (with name)                                       type)                      results)

  open-graph            og:title, og:description,         All                  Any missing      --           Recommended   BP
                        og:image, og:url, og:type                                                                          

  twitter-card          twitter:card                      Present              Missing          --           Tip           BP

  lang                  \<html lang\>                     Present and matches  Missing or       --           Recommended   Google
                                                          the detected         mismatched                                  
                                                          language                                                         

  charset               UTF-8 declared                    Yes                  Missing          --           Tip           BP

  favicon               link rel\~=icon                   Present              Missing          --           Tip           Google

  meta-keywords         Meta keywords tag                 Absent               Present: "Google --           Tip           Google
                                                                               ignores this                                
                                                                               tag"                                        
  -----------------------------------------------------------------------------------------------------------------------------------

**7.7 Trust and freshness (E-E-A-T signals)** (deferred to v1.1; don't
build in v1.0)

  -----------------------------------------------------------------------------------
  ID       Check                   Good    Warn       Bad   Tier          Evidence
  -------- ----------------------- ------- ---------- ----- ------------- -----------
  author   Author shown (schema    Found   Not found  --    Recommended   Google
           author, meta                                                   (E-E-A-T
           name=author, rel=author                                        guidance)
           or a byline element)                                           

  dates    datePublished /         Found   Not found, --    Tip           Google
           dateModified in schema,         or                             
           or a \<time\> element           modified                       
                                           over 12                        
                                           months ago                     
  -----------------------------------------------------------------------------------

**7.8 Answer readiness** (SEO score; featured snippets and AI Overviews)

  --------------------------------------------------------------------------------------------------
  ID                  Check                                Good    Warn      Bad   Tier   Evidence
  ------------------- ------------------------------------ ------- --------- ----- ------ ----------
  direct-answer       A 40--60 word paragraph containing   Found   Not found --    Tip    CTR
                      the keyword within the first 200                                    
                      words                                                               

  question-headings   At least one H2/H3 phrased as a      Found   None      --    Tip    CTR
                      question (ends in ? or starts                                       
                      how/what/why/when/which/can/is/do)                                  
  --------------------------------------------------------------------------------------------------

Don't recommend adding FAQ schema for rich results: Google shows FAQ
rich results only for a small set of authoritative sites (see Sources).

**7.9 Accessibility** (Accessibility counter, not scored)

  ---------------------------------------------------------------------------------
  ID               Check            Good      Warn         Bad   Tier   Evidence
  ---------------- ---------------- --------- ------------ ----- ------ -----------
  heading-order    No skipped       None      Skips (list  --    Tip    BP (Google
                   heading levels   skipped   them, e.g.                ignores the
                                              H2→H4)                    order)

  empty-headings   No empty         None      Any          --    Tip    BP
                   headings                                             

  table-headers    Tables have      All       Any without  --    Tip    BP
                   \<th\>                                               
  ---------------------------------------------------------------------------------

## 8. Scoring

There are two scores. The **SEO score** covers groups 7.1--7.3, 7.5 and
7.8 (and 7.6--7.7 once they ship in v1.1). The **Readability score**
covers group 7.4. Both use the same weighted formula. A failed Critical
check caps the SEO score, so content with no title, or without the focus
keyword in title or text, can never look green.

  -----------------------------------------------------------------------
  Tier             Weight   Meaning
  ---------------- -------- ---------------------------------------------
  Critical         5        The page can't rank or can't be understood
                            without it

  Important        3        A clear, documented ranking or snippet factor

  Recommended      2        Best practice with a measurable benefit

  Tip              0.5      Click-through or polish heuristics
  -----------------------------------------------------------------------

\\text{score} = \\operatorname{round}\\left(100 \\times \\frac{\\sum_i
w_i v_i}{\\sum_i w_i}\\right), \\qquad v\_{good}=1,\\ v\_{warn}=0.5,\\
v\_{bad}=0

-   Skipped checks (no keyword, wrong language, no images, not a full
    page) are left out of both sums, so the score never drops for
    something that doesn't apply.

-   **Cap:** if any Critical check is bad, SEO score = min(score, 50).

-   Pillar mode uses the same formula; it only changes targets and tiers
    (sections 5 and 7.4).

-   Colours: 81+ green (Good), 51--80 amber (Needs work), 50 or less red
    (Poor), as in Rank Math.

-   Each group header shows Rank Math's style of summary: "All good" or
    "N errors" (bad + warn, Tips not counted).

**Fix these first**

1.  Take every check that is bad or warn.

2.  Rank by weight × (bad = 1, warn = 0.5), then by group order, then by
    catalogue order.

3.  Show the top 5. Leave Tips out unless fewer than 5 other items
    remain.

4.  Each line gives the fix in one sentence and how many points it would
    add to the SEO score (worked out by re-scoring with that check set
    to good).

## 9. Live URL: PageSpeed Insights (v1.1)

**Deferred to v1.1; don't build in v1.0.** The Live URL panel calls the
PageSpeed Insights API v5 from the browser. It reports real-user Core
Web Vitals first, Lighthouse lab data second and failed Lighthouse SEO
audits third. It needs internet; every other feature works offline.

**Request:** GET
https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=...&strategy=mobile\|desktop&category=PERFORMANCE&category=SEO&category=ACCESSIBILITY&category=BEST_PRACTICES\[&key=...\].
Abort after 90 s. Cache the last result per URL+strategy in
sessionStorage for 10 minutes.

**1. Core Web Vitals (field data, the real ranking signal)**

Read loadingExperience.metrics. If it has no metrics, fall back to
originLoadingExperience and label it "whole-site data". If neither has
data, say "Not enough real-user data for this URL".

  ------------------------------------------------------------------------------
  Metric   API key                         Good        Needs          Poor
                                                       improvement    
  -------- ------------------------------- ----------- -------------- ----------
  LCP      LARGEST_CONTENTFUL_PAINT_MS     ≤ 2,500 ms  2,501--4,000   \> 4,000
                                                       ms             ms

  INP      INTERACTION_TO_NEXT_PAINT       ≤ 200 ms    201--500 ms    \> 500 ms

  CLS      CUMULATIVE_LAYOUT_SHIFT_SCORE   ≤ 0.1       0.11--0.25     \> 0.25
           (the API gives CLS × 100;                                  
           divide by 100)                                             
  ------------------------------------------------------------------------------

Show the 75th-percentile value, its category and an overall "Core Web
Vitals: Passed / Failed" (passed = all three good). FID is gone; never
show it.

**2. Lab data (Lighthouse)**

-   Four category badges: Performance, SEO, Accessibility, Best
    practices (score × 100; 90+ green, 50--89 amber, under 50 red).

-   Tiles: LCP, CLS, TBT (lab stand-in for INP), FCP and Speed Index,
    from lighthouseResult.audits\[\*\].displayValue.

-   Top 5 performance opportunities: audits with details.type ===
    \'opportunity\', sorted by details.overallSavingsMs.

**3. Lighthouse SEO audits**

List every audit in categories.seo.auditRefs with score \< 1, skipping
notApplicable, manual and informative. Show the title and the
description (with Markdown links turned into plain text).

**Errors and states:** invalid URL; offline (navigator.onLine ===
false); quota exceeded (tell the user to add a free PageSpeed Insights
API key from Google Cloud, saved in localStorage key psiKey); timeout;
any other error.message. The button always resets.

**Roadmap tie-in (phase 6):** with the optional Cloudflare Worker, the
same panel can also fetch the URL's HTML and run the full checklist on
it, so users don't have to paste source.

## 10. Security, privacy, accessibility and the tool's own SEO

Nothing pasted may run, load or leave the browser. The tool's own page
must score 81+ in its own SEO check and 90+ in Lighthouse SEO and
Accessibility.

**Security and privacy**

-   Parse only with DOMParser or createHTMLDocument. Mozilla Readability
    gets a clone of that inert document.

-   Build all output with createElement + textContent. ESLint bans
    innerHTML, outerHTML assignments, insertAdjacentHTML, document.write
    and eval.

-   Pasted content lives only inside the Tiptap editor, whose schema
    drops scripts, event handlers and javascript: links (section 5.1).
    Images from http(s), data or blob URLs are displayed, because they
    are the user's own content. Nothing else from a paste becomes a live
    element.

-   Content Security Policy for v1.0: default-src \'self\'; script-src
    \'self\' \'unsafe-inline\'; style-src \'self\' \'unsafe-inline\';
    img-src \'self\' data: blob: https:; connect-src \'self\';
    worker-src \'self\' blob:. v1.1 adds https://www.googleapis.com to
    connect-src for the Live URL panel.

-   localStorage holds only the draft, the inputs and the keyword
    history (plus the API key in v1.1), always inside try/catch, with a
    "Clear my data" button. The offline file has no analytics; the
    hosted build sends only the cookie-less event names listed in
    section 1.

**Accessibility**

-   Every control has a \<label\>. Score rings use role=\"img\" with an
    aria-label like "SEO score 72 out of 100, needs work", and
    aria-live=\"polite\" announces changes.

-   Status uses an icon and words, never colour alone. Contrast is at
    least 4.5:1 in light and dark modes. The page works fully by
    keyboard, with a visible focus ring.

-   Respect prefers-reduced-motion.

**The tool's own SEO (so the site itself ranks)**

-   Title "Free SEO Checker -- Rank Math-Style Content Analysis for Any
    Site" (keep it under 580 px). Add a matching meta description, one
    H1, canonical, Open Graph and a 1200 × 630 image.

-   JSON-LD: WebApplication (applicationCategory "BusinessApplication",
    offers.price 0) and BreadcrumbList.

-   Help content below the tool, about 1,200 words: how to use it, what
    every group means, how scores work and why the tool disagrees with
    other tools sometimes (the evidence badges). Use question-style H2s.

-   Later: one landing page per check (for example "Keyword density
    checker" or "Meta description length checker") linking back to the
    tool. This targets long-tail searches.

-   robots.txt, sitemap.xml and a fast page: an LCP under 1.5 s on the
    static host.

## 11. Testing, calibration and acceptance criteria

The build is done when unit, browser and calibration tests all pass.
Calibration matters most: on real posts, the tool must agree with Rank
Math on at least 90% of the tests the two share, and explain every
difference.

**Unit tests (Vitest + jsdom), 90%+ line coverage on parse/, text/,
checks/, score.js**

-   Every check: one test per threshold edge (for example, URL length
    75/76/115/116, title width 580/581 px using a stubbed measurer,
    density 0/0.49/0.5/2.5/2.51/3.01%).

-   Keyword levels: "running shoes" matches "running shoe" (Forms) but
    not "shoes for running"; "cat" never matches "category"; Urdu exact
    matching works.

-   Main content: a fixture with a 900-word nav + footer around a
    600-word \<article\> reports about 600 words and doesn't count menu
    links.

-   Language: Urdu, Hindi and mixed fixtures skip the English-only
    checks and never mark them bad.

-   Scoring: weights, skips, the Critical cap and the order of Fix these
    first.

**Browser tests (Playwright on dist/index.html via file://)**

  -----------------------------------------------------------------------
  Scenario                          Expected
  --------------------------------- -------------------------------------
  Context offline, Load sample      Both scores render, no console
                                    errors, no network requests

  Paste a script/onerror payload    Nothing runs (window.\_\_pwned stays
                                    false); no image request

  Full page with noindex            SEO score ≤ 50 and "indexable" first
                                    in Fix these first

  Pillar mode on, no TOC            toc is bad and its weight rises

  Mocked PSI response with field    LCP/INP/CLS with correct categories;
  data                              CLS 9 → 0.09

  Mocked PSI response without field Falls back to origin data, then "Not
  data                              enough real-user data"

  375 px viewport                   No horizontal scroll

  5,000-word paste                  Report updates within 500 ms of the
                                    last keystroke; typing stays smooth
                                    (the worker runs)
  -----------------------------------------------------------------------

For v1.0, skip the noindex row and the two PageSpeed rows (they return
with v1.1). Add the paste tests from section 5.1 and one test for each
user story in section 1.

**Calibration against Rank Math (tests/calibration/)**

1.  Take 10 published posts from a WordPress site running Rank Math,
    mixed lengths, at least 2 failing some tests.

2.  For each post, save the page HTML, the focus keyword and a
    screenshot of Rank Math's sidebar, then record each test as
    pass/fail in expected.json.

3.  A test maps each Rank Math test to our check ID and compares the
    results.

4.  Pass: at least 90% agreement overall. Every disagreement must be
    listed in KNOWN_DIFFERENCES.md with a reason from section 2 (for
    example, density bands or the word-count target).

**Manual release checklist**

-   [ ] Double-click dist/index.html with Wi-Fi off; everything except
    Live URL works.

-   [ ] Live URL on 3 real sites (one with no field data).

-   [ ] Run the deployed site through itself and through PageSpeed
    Insights: SEO score 81+ in the tool; Lighthouse SEO and
    Accessibility 90+.

-   [ ] Chrome, Firefox, Edge and Safari (iOS).

## 12. Build phases, deployment, roadmap and the Claude Code prompt

Build in 6 phases and stop for review after each one. Phases 1--5 give a
complete offline tool. Phase 6 is v1.1.

1.  **Setup:** Vite + single-file plugin, ESLint (security bans),
    Prettier, Vitest, Playwright; scripts dev, build, test, test:e2e,
    test:calibration.

2.  **Text and parsing:** parse/ (detect, Markdown, main content),
    lang/, text/ (words, sentences, three keyword levels, pixel
    measurement) with unit tests.

3.  **Checks and scoring:** the registry and the 45 v1.0 checks from
    section 7, score.js and presets.js, each with edge tests.

4.  **Interface:** the paste editor and its fixture tests (section 5.1),
    inputs, autosave, two score rings, Fix these first, desktop/mobile
    search previews, groups with evidence badges, filters, copy/JSON
    export, keyword history, the worker. Port the v1 look and sample
    page.

5.  **Polish:** "Show me where" highlighting, security/accessibility
    hardening, help content and the tool's own SEO (section 10), the
    full Playwright suite and the calibration harness.

6.  **v1.1:** a Cloudflare Worker GET /fetch?url= that returns the page
    HTML (with a 2 MB limit, text/html only, private IP ranges blocked,
    30 requests per minute per IP), so a URL can run the full checklist,
    plus the Live URL panel (section 9), the 7.6/7.7 checks and the
    deferred image checks.

**Deployment (free):** Cloudflare Pages or Netlify, connected to the
GitHub repo (build npm run build, output dist). Add a custom domain,
submit sitemap.xml in Google Search Console, and turn on AdSense only
after traffic is steady (ads must not slow the tool page).

**Roadmap after v1.0**

-   Readability in Urdu, Hindi and Arabic (sentence and paragraph rules
    first; formulas later).

-   A Chrome extension and a WordPress plugin that reuse checks/ to
    analyse the live editor.

-   Optional AI suggestions (bring-your-own API key) for titles, meta
    descriptions and missing topics.

-   Site crawl with SEOnaut on a small VPS for internal-link maps and
    duplicate titles.

**Prompt to paste into Claude Code**

Read SPEC.md in this folder. It is the complete v2 specification for a
free,\
offline-capable, Rank Math-style SEO content analyzer.
seo-checklist-tool.html\
is the v1 prototype: reuse its look and SAMPLE page only; where it
differs from\
SPEC.md, SPEC.md wins.\
\
Build v1.0 only: phases 1--5 in section 12 (phase 6 is v1.1).\
Section 1 (product requirements) and section 5.1 (paste editor) define
scope. Before each phase, list the files\
you will create and the tests you will write. After each phase, run all
tests,\
fix failures, show me a short summary, and STOP until I say continue.\
\
Rules:\
- Implement every check in section 7 NOT marked deferred, with its exact
id, thresholds, tier and\
evidence, and the scoring in section 8.\
- Use only these runtime libraries: Tiptap (core, starter-kit, link,
image,\
table), \@mozilla/readability, syllable, flesch,\
stemmer. Do not copy code or word lists from Rank Math or Yoast; write
our own\
power-word, sentiment, transition and stopword lists.\
- Analysis code must be pure functions running in a Web Worker; the UI
only renders.\
- Never use innerHTML, outerHTML, insertAdjacentHTML, document.write or
eval.\
- \`npm run build\` must output one dist/index.html that works offline
by double-click.\
- Done = npm test, npm run test:e2e and npm run test:calibration pass,
90%+\
coverage on parse/, text/, checks/ and score.js, zero console errors.\
\
At the end, explain how to run it locally, how to add a new check, and
how to\
deploy it to Cloudflare Pages.

## Sources

-   [Google SEO Starter
    Guide](https://developers.google.com/search/docs/fundamentals/seo-starter-guide):
    no magic word count, heading order doesn't matter, meta keywords
    ignored, keyword stuffing is spam

-   [Google: Control your snippets / meta
    descriptions](https://developers.google.com/search/docs/appearance/snippet):
    no length limit; truncated to the device width

-   [Google: Influencing title
    links](https://developers.google.com/search/docs/appearance/title-link):
    title best practices and common issues (outdated years, half-empty
    titles)

-   [Google: Changes to HowTo and FAQ rich results (Aug
    2023)](https://developers.google.com/search/blog/2023/08/howto-faq-changes)

-   [web.dev: INP is a Core Web
    Vital](https://web.dev/blog/inp-cwv-launch) and [How the Core Web
    Vitals thresholds were
    defined](https://web.dev/articles/defining-core-web-vitals-thresholds)

-   [Lighthouse
    overview](https://developer.chrome.com/docs/lighthouse/overview) and
    [Lighthouse link-text audit](https://web.dev/link-text)

-   [Rank Math: Score 100/100 in post
    tests](https://rankmath.com/kb/score-100-in-tests/): test list,
    content-length bands, density, URL length, 120-word paragraphs,
    media, score colours

-   [Rank Math content-analyzer
    (GitHub)](https://github.com/rankmath/content-analyzer)

-   [YoastSEO.js on npm](https://www.npmjs.com/package/yoastseo)
    (GPL-3.0)

-   [syllable](https://www.npmjs.com/package/syllable),
    [stemmer](https://www.npmjs.com/package/stemmer),
    [retext-readability](https://www.npmjs.com/package/retext-readability)
    (MIT)

-   [SEOnaut](https://github.com/StJudeWasHere/seonaut) (MIT)
