# Calibrating against Rank Math

`npm run test:calibration` compares this tool with Rank Math on real posts. It
passes when the two agree on at least 90% of the tests they share, and every
disagreement is on a test explained in [KNOWN_DIFFERENCES.md](../../../KNOWN_DIFFERENCES.md).

## Recording a post (about 5 minutes each)

Pick 10 published posts from a WordPress site running Rank Math: a mix of short
and long posts, with at least 2 that fail some Rank Math tests.

For each post:

1. Make a folder `posts/<post-slug>/`.
2. Open the live post, press **Ctrl+S / Cmd+S** and save it as
   `posts/<post-slug>/page.html` ("Webpage, HTML only" is enough).
3. Open the post in the WordPress editor and expand Rank Math's sidebar
   (General → all four groups). Take a screenshot and save it as
   `posts/<post-slug>/rank-math.png`.
4. Create `posts/<post-slug>/expected.json`:

```json
{
  "keyword": "pipedrive review",
  "contentType": "blog",
  "checkedOn": "2026-12-08",
  "rankMath": {
    "keyword-in-title": "pass",
    "keyword-in-meta": "pass",
    "keyword-in-url": "pass",
    "keyword-at-start": "pass",
    "keyword-in-content": "pass",
    "content-length": "fail",
    "keyword-in-subheadings": "pass",
    "keyword-in-image-alt": "fail",
    "keyword-density": "fail",
    "url-length": "pass",
    "external-links": "pass",
    "dofollow-links": "pass",
    "internal-links": "pass",
    "keyword-near-title-start": "pass",
    "title-sentiment": "pass",
    "title-power-word": "pass",
    "title-number": "pass",
    "table-of-contents": "fail",
    "short-paragraphs": "pass",
    "media": "pass"
  }
}
```

- Use the keys from [map.json](map.json); it lists the label each test has in
  Rank Math's sidebar.
- A green test is `"pass"`. Red or orange is `"fail"`. If Rank Math doesn't
  show a test, use `"n/a"` or leave it out.
- `keyword` is the post's Rank Math focus keyword (the first one if there are
  several). `checkedOn` is the date you recorded it.
- Optional: `title`, `metaDescription` and `url` override what is read from the
  saved page, if the SEO title in Rank Math differs.

## What the test does

For each post it analyses `page.html` the way the HTML source tab does (main
content only, head tags for title, description and URL), maps our results to
pass/fail (good = pass, warning or error = fail, skipped = not compared) and
compares them with `expected.json`.
