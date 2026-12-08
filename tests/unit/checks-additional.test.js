import { describe, it, expect } from 'vitest';
import { doc, p, h, img, link, prose, check, status } from '../helpers/doc.js';

/** A text of `total` words where `uses` of them are "zebra". */
function densityDoc(uses, total) {
  const w = Array.from({ length: total }, (_, i) => `filler${i}`);
  const step = Math.floor(total / uses);
  for (let i = 0; i < uses; i++) w[i * step] = 'zebra';
  return doc(p(w.join(' ')));
}

describe('kw-in-subheadings', () => {
  const kw = { keyword: 'zebra' };
  const subs = (n, withKw) =>
    Array.from({ length: n }, (_, i) => h(2, i < withKw ? `Zebra fact ${i}` : `Other ${i}`));
  it('skips with no subheadings', () =>
    expect(status('kw-in-subheadings', doc(p('x')), kw)).toBe('skip'));
  it('none, 1–75% and over 75%', () => {
    expect(status('kw-in-subheadings', doc(subs(4, 0)), kw)).toBe('warn');
    expect(status('kw-in-subheadings', doc(subs(4, 1)), kw)).toBe('good');
    expect(status('kw-in-subheadings', doc(subs(4, 3)), kw)).toBe('good');
    expect(check('kw-in-subheadings', doc(subs(4, 4)), kw)).toMatchObject({
      status: 'warn',
      items: expect.any(Array),
    });
  });
  it('ignores H1 and H5+', () => {
    expect(status('kw-in-subheadings', doc(h(1, 'Zebra'), h(5, 'Zebra')), kw)).toBe('skip');
  });
});

describe('kw-in-alt', () => {
  const kw = { keyword: 'zebra' };
  it('skip, found and not found', () => {
    expect(status('kw-in-alt', doc(p('x')), kw)).toBe('skip');
    expect(status('kw-in-alt', doc(p(img('a.png', 'A zebra running'))), kw)).toBe('good');
    expect(status('kw-in-alt', doc(p(img('a.png', 'A lion')), p(img('b.png', null))), kw)).toBe(
      'warn',
    );
  });
});

describe('kw-density', () => {
  const kw = { keyword: 'zebra' };
  const d = (uses, total) => check('kw-density', densityDoc(uses, total), kw);
  it('edges 0 / 0.49 / 0.5 / 2.5 / 2.51 / 3.0 / 3.01 %', () => {
    expect(check('kw-density', doc(p(prose(100))), kw).status).toBe('warn'); // 0 uses: warn, never bad
    expect(d(49, 10000).status).toBe('warn');
    expect(d(1, 200).status).toBe('good');
    expect(d(5, 200).status).toBe('good');
    expect(d(251, 10000).status).toBe('warn');
    expect(d(6, 200).status).toBe('warn');
    expect(d(301, 10000)).toMatchObject({ status: 'bad', evidence: 'google' });
  });
  it('shows the Rank Math sweet spot as a tip, not a requirement', () => {
    expect(d(1, 100).tip).toMatch(/Rank Math gives full marks at 1–1.5%/);
  });
  it('skips with no content', () => expect(status('kw-density', doc(), kw)).toBe('skip'));
});

describe('url-length', () => {
  const url = (len) => 'https://x.com/' + 'a'.repeat(len - 14);
  it('75 / 76 / 115 / 116', () => {
    expect(status('url-length', doc(), { url: url(75) })).toBe('good');
    expect(status('url-length', doc(), { url: url(76) })).toBe('warn');
    expect(status('url-length', doc(), { url: url(115) })).toBe('warn');
    expect(status('url-length', doc(), { url: url(116) })).toBe('bad');
  });
  it('ignores the query and fragment; skips without a URL', () => {
    expect(status('url-length', doc(), { url: url(75) + '?utm=' + 'x'.repeat(80) + '#top' })).toBe(
      'good',
    );
    expect(status('url-length', doc())).toBe('skip');
  });
});

describe('internal-links / external-links / dofollow-external', () => {
  const short = (...links) => doc(p('Read ', ...links, ' now.'));
  const long = (...links) => doc(p(prose(700)), p(...links));
  it('short text needs 1 internal link', () => {
    expect(status('internal-links', short(link('guide', '/guide')))).toBe('good');
    expect(status('internal-links', short())).toBe('bad');
  });
  it('600+ words needs 2', () => {
    expect(status('internal-links', long(link('a', '/a'), link('b', 'b.html')))).toBe('good');
    expect(check('internal-links', long(link('a', '/a')))).toMatchObject({
      status: 'warn',
      tip: expect.stringMatching(/page URL/),
    });
  });
  it('absolute links to the page’s own host are internal (www ignored)', () => {
    const d = long(link('a', 'https://www.x.com/a'), link('b', '//x.com/b'));
    expect(status('internal-links', d, { url: 'https://x.com/post' })).toBe('good');
    expect(status('internal-links', d)).toBe('bad');
  });
  it('anchors, mailto and tel are neither internal nor external', () => {
    const d = short(link('top', '#top'), link('mail', 'mailto:a@b.c'), link('call', 'tel:1'));
    expect(status('internal-links', d)).toBe('bad');
    expect(status('external-links', d)).toBe('warn');
  });
  it('external links and dofollow', () => {
    expect(status('external-links', short(link('src', 'https://other.org')))).toBe('good');
    expect(status('dofollow-external', short(link('src', '/x')))).toBe('skip');
    expect(
      status(
        'dofollow-external',
        short(
          link('src', 'https://o.org', 'nofollow noopener'),
          link('ad', 'https://p.org', 'sponsored'),
        ),
      ),
    ).toBe('warn');
    expect(status('dofollow-external', short(link('src', 'https://o.org', 'noopener')))).toBe(
      'good',
    );
    expect(check('dofollow-external', short(link('x', 'https://o.org')))).toMatchObject({
      tier: 'tip',
      evidence: 'google',
    });
  });
});

describe('topic-coverage', () => {
  const d = doc(
    h(2, 'How to choose a size'),
    p('Cushioning matters. For trail running, pick grip. Price varies.'),
  );
  it('skips without related terms', () => expect(status('topic-coverage', d)).toBe('skip'));
  it('≥70% good and lists anything missing', () => {
    const r = check('topic-coverage', d, {
      relatedTerms: 'cushioning\ntrail running\nprice\nwaterproof',
    });
    expect(r.status).toBe('good');
    expect(r.msg).toMatch(/3 of 4.*waterproof/);
  });
  it('40–69% warn, under 40% bad', () => {
    expect(status('topic-coverage', d, { relatedTerms: 'cushioning\nwaterproof' })).toBe('warn');
    expect(status('topic-coverage', d, { relatedTerms: 'waterproof\nweight\nbrand' })).toBe('bad');
  });
  it('matches question terms by their words, and headings', () => {
    const r = check('topic-coverage', d, {
      relatedTerms: 'what size should I choose?\nhow to choose a size',
    });
    expect(r.status).toBe('good');
  });
});

describe('kw-history', () => {
  const kw = { keyword: 'zebra' };
  it('new, seen before, and an unreadable date', () => {
    expect(status('kw-history', doc(p('x')), kw)).toBe('good');
    expect(
      check('kw-history', doc(p('x')), { ...kw, keywordSeenOn: '2026-12-03T10:00:00Z' }).msg,
    ).toMatch(/3 Dec 2026/);
    expect(check('kw-history', doc(p('x')), { ...kw, keywordSeenOn: 'nonsense' }).msg).toMatch(
      /before\./,
    );
  });
});
