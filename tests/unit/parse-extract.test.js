// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { domToDoc, videoProvider } from '../../src/parse/domToDoc.js';
import { extractContent, nodeSize, offsetToPos, fileNameOf } from '../../src/parse/extract.js';

const fromHtml = (html) => {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return extractContent(domToDoc(doc.body));
};

describe('domToDoc + extractContent', () => {
  it('extracts headings with levels and ids', () => {
    const c = fromHtml('<h1>Main</h1><h2 id="a">Sub <em>one</em></h2><h3></h3>');
    expect(c.headings).toEqual([
      expect.objectContaining({ level: 1, text: 'Main', id: null }),
      expect.objectContaining({ level: 2, text: 'Sub one', id: 'a' }),
      expect.objectContaining({ level: 3, text: '' }),
    ]);
  });
  it('classifies paragraphs, list items, quotes, table cells and code', () => {
    const c = fromHtml(
      '<p>Para</p><ul><li>Item</li></ul><blockquote><p>Q</p></blockquote>' +
        '<table><tr><th>H</th></tr><tr><td>C</td></tr></table><pre>x = 1</pre>',
    );
    expect(c.blocks.map((b) => b.kind)).toEqual([
      'paragraph',
      'listItem',
      'quote',
      'tableCell',
      'tableCell',
      'code',
    ]);
    expect(c.lists).toBe(1);
    expect(c.tables).toEqual([expect.objectContaining({ hasHeader: true })]);
    expect(c.blocks.at(-1).proseText).toBe('');
  });
  it('tables without th have no header', () => {
    expect(fromHtml('<table><tr><td>a</td></tr></table>').tables[0].hasHeader).toBe(false);
  });
  it('extracts links with rel, merging split text nodes', () => {
    const c = fromHtml(
      '<p>See <a href="https://x.com" rel="nofollow">the <b>best</b> guide</a>.</p>',
    );
    expect(c.links).toEqual([
      expect.objectContaining({ href: 'https://x.com', rel: 'nofollow', text: 'the best guide' }),
    ]);
  });
  it('neutralises javascript: links and keeps missing href as null', () => {
    const c = fromHtml('<p><a href="javascript:alert(1)">x</a> <a>y</a> <a href="#">z</a></p>');
    expect(c.links.map((l) => l.href)).toEqual(['', null, '#']);
  });
  it('extracts images with alt (null when missing) and file names', () => {
    const c = fromHtml(
      '<p><img src="https://x.com/a/IMG_1234.jpg?w=2" alt="Shoe"></p><img src="b.png">' +
        '<img src="d.png" alt="" role="presentation">',
    );
    expect(c.images.map((i) => [i.alt, i.filename, i.decorative])).toEqual([
      ['Shoe', 'IMG_1234.jpg', false],
      [null, 'b.png', false],
      ['', 'd.png', true],
    ]);
  });
  it('an image-only paragraph has no prose words', () => {
    const c = fromHtml('<p><img src="a.png" alt="x"></p>');
    expect(c.blocks[0]).toMatchObject({ imageCount: 1, text: '' });
  });
  it('recognises YouTube, Vimeo and video tags; ignores other iframes', () => {
    const c = fromHtml(
      '<iframe src="https://www.youtube.com/embed/x"></iframe><iframe src="https://player.vimeo.com/1"></iframe>' +
        '<video><source src="a.mp4"></video><iframe src="https://ads.example.com"></iframe>',
    );
    expect(c.videos.map((v) => v.provider)).toEqual(['youtube', 'vimeo', 'video']);
    expect(videoProvider('https://youtu.be/x')).toBe('youtube');
  });
  it('marks table-of-contents blocks and excludes them from lists', () => {
    const c = fromHtml(
      '<div class="ez-toc-container"><ul><li><a href="#a">A</a></li></ul></div><nav id="toc"><ol><li>x</li></ol></nav>',
    );
    expect(c.tocBlocks).toBe(2);
    expect(c.lists).toBe(0);
    expect(c.blocks.every((b) => b.inToc)).toBe(true);
    expect(c.links[0].inToc).toBe(true);
  });
  it('a toc class on the list itself', () => {
    expect(fromHtml('<ul class="toc"><li>a</li></ul>').tocBlocks).toBe(1);
  });
  it('wraps loose inline content in paragraphs and skips scripts', () => {
    const c = fromHtml('<div>Loose <b>text</b><script>evil()</script><p>Para</p>tail</div>');
    expect(c.blocks.map((b) => b.text)).toEqual(['Loose text', 'Para', 'tail']);
  });
  it('excludes inline code from prose text but keeps offsets', () => {
    const c = fromHtml('<p>Run <code>npm test</code> now</p>');
    expect(c.blocks[0].proseText).toBe('Run          now');
    expect(c.blocks[0].text).toBe('Run npm test now');
  });
  it('line breaks become newlines', () => {
    expect(fromHtml('<p>a<br>b</p>').blocks[0].text).toBe('a\nb');
  });
  it('empty paragraphs and empty lists', () => {
    const c = fromHtml(
      '<p> </p><ul></ul><blockquote></blockquote><table></table><pre></pre><iframe></iframe>',
    );
    expect(c.blocks.map((b) => b.kind)).toEqual(['paragraph', 'code']);
  });
});

describe('ProseMirror positions', () => {
  const doc = {
    type: 'doc',
    content: [
      { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Hi' }] },
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: 'Go ' },
          { type: 'image', attrs: { src: 'a.png', alt: '' } },
          { type: 'text', text: 'here', marks: [{ type: 'link', attrs: { href: '/x' } }] },
          { type: 'hardBreak' },
          { type: 'unknownInline' },
        ],
      },
      { type: 'horizontalRule' },
      { type: 'videoEmbed', attrs: { provider: 'youtube', url: 'u' } },
      {
        type: 'bulletList',
        content: [
          {
            type: 'listItem',
            content: [{ type: 'paragraph', content: [{ type: 'text', text: 'li' }] }],
          },
        ],
      },
    ],
  };
  const c = extractContent(doc);

  it('node sizes', () => {
    expect(nodeSize(doc.content[0])).toBe(4); // open + "Hi" + close
    expect(nodeSize({ type: 'image' })).toBe(1);
    expect(nodeSize(null)).toBe(0);
  });
  it('blocks, images and links carry positions', () => {
    expect(c.blocks[0]).toMatchObject({ from: 0, to: 4 });
    // paragraph starts at 4; text "Go " at 5..8; image at 8; "here" at 9..13
    expect(c.images[0]).toMatchObject({ from: 8, to: 9 });
    expect(c.links[0]).toMatchObject({ from: 9, to: 13, text: 'here' });
    expect(c.videos[0]).toMatchObject({ provider: 'youtube' });
    expect(c.blocks.at(-1)).toMatchObject({ kind: 'listItem', text: 'li' });
  });
  it('maps text offsets to positions', () => {
    const para = c.blocks[1];
    expect(offsetToPos(para, 0)).toBe(5);
    expect(offsetToPos(para, 4)).toBe(10); // "h|ere" — after the image
    expect(offsetToPos({ segments: [], from: 7 }, 3)).toBe(8);
  });
  it('handles an empty or missing doc', () => {
    expect(extractContent({ type: 'doc' }).blocks).toEqual([]);
    expect(extractContent(undefined).blocks).toEqual([]);
  });
  it('file names', () => {
    expect(fileNameOf('data:image/png;base64,xx')).toBe('');
    expect(fileNameOf('https://x.com/a%20b.png#f')).toBe('a b.png');
    expect(fileNameOf('https://x.com/%E0%A4%A.png')).toBe('%E0%A4%A.png');
    expect(fileNameOf('')).toBe('');
  });
});
