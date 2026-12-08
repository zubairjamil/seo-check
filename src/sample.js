// Sample article for "Load sample" and for the sample report. Written for this
// project. It deliberately has a few problems so the report has fixes to show.
const t = (text, marks) => (marks ? { type: 'text', text, marks } : { type: 'text', text });
const a = (text, href, rel) => t(text, [{ type: 'link', attrs: { href, rel: rel || null } }]);
const b = (text) => t(text, [{ type: 'bold' }]);
const p = (...c) => ({
  type: 'paragraph',
  content: c.map((x) => (typeof x === 'string' ? t(x) : x)),
});
const h = (level, text, id) => ({
  type: 'heading',
  attrs: { level, id: id || null },
  content: [t(text)],
});
const li = (...c) => ({ type: 'listItem', content: [p(...c)] });
const img = (src, alt) => ({ type: 'image', attrs: { src, alt } });

const SHOE_SVG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="400" viewBox="0 0 400 200"><rect width="400" height="200" fill="#eef2ff"/><path d="M60 140c40-10 70-60 110-60 20 0 30 20 60 25s80 5 110 20v25H60z" fill="#4f46e5"/><rect x="60" y="150" width="280" height="12" rx="6" fill="#1e1b4b"/></svg>',
  );

export const SAMPLE_INPUTS = {
  contentType: 'blog',
  keyword: 'running shoes',
  secondary: 'trail running shoes, cushioning',
  relatedTerms:
    'heel drop\ngait analysis\ncushioning\ntoe box\nhow often should you replace running shoes',
  title: 'How to Choose Running Shoes in 2025: A Simple Guide',
  metaDescription:
    'Learn how to choose running shoes that fit your feet, your gait and your goals, with a simple checklist you can use in any store.',
  url: 'https://example.com/blog/how-to-choose-running-shoes',
};

export const SAMPLE_DOC = {
  type: 'doc',
  content: [
    h(1, 'How to Choose Running Shoes'),
    p(
      'Choosing running shoes can feel confusing, because every brand promises comfort and speed. The good news is that a few simple checks tell you most of what you need to know. In this guide, we explain how fit, cushioning and your running style affect your choice, so you can buy with confidence.',
    ),
    p(img(SHOE_SVG, 'Side view of a blue running shoe')),
    h(2, 'Why do the right running shoes matter?', 'why'),
    p(
      'The right pair reduces discomfort and helps you run more often. A shoe that is too tight can cause blisters, while one that is too loose lets your foot slide. For example, many beginners buy shoes half a size too small, because they choose the size they wear every day. As a result, their toes hit the front of the shoe on long runs.',
    ),
    h(2, 'Start with fit', 'fit'),
    p(
      'Fit matters more than any feature. Try shoes in the afternoon, when your feet are slightly larger. Leave about a thumb’s width between your longest toe and the end of the shoe. Check that the ',
      b('toe box'),
      ' gives your toes room to spread, and that your heel does not slip when you walk. Shoes were designed for many foot shapes, but your own foot is what counts. Walk and jog in the store if you can, and take your time. The shop staff will usually let you test several pairs on a treadmill or a short track. Bring the socks you usually run in, since thick socks change the fit. Most importantly, trust how the shoe feels in the first minute rather than the label on the box or the price tag.',
    ),
    h(2, 'Cushioning and heel drop', 'cushioning'),
    p(
      'Cushioning is the foam between your foot and the ground. More cushioning feels soft and protects your legs on long runs, while less cushioning gives you more feel for the ground. Heel drop is the height difference between the heel and the toe. However, there is no single best value: most runners do well between 4 and 10 millimetres.',
    ),
    {
      type: 'bulletList',
      content: [
        li(b('Max cushioning:'), ' long, easy runs and recovery days.'),
        li(b('Balanced cushioning:'), ' everyday training for most runners.'),
        li(b('Minimal cushioning:'), ' short, fast runs once your legs are used to it.'),
      ],
    },
    h(2, 'Road or trail running shoes?', 'trail'),
    p(
      'Road shoes are lighter and smoother on pavement. Trail running shoes have deeper grip, a tougher upper and often a rock plate to protect your feet on stony paths. If you run on both, a hybrid shoe is a sensible middle ground.',
    ),
    h(2, 'Do you need a gait analysis?', 'gait'),
    p(
      'Many running shops offer a gait analysis, where they film you on a treadmill. It can be useful, but it is not essential. Comfort is the best guide: research suggests that runners who choose the shoe that feels most comfortable have fewer problems. You can read more about this ',
      a('here', 'https://example.org/comfort-study'),
      '.',
    ),
    h(2, 'When to replace your shoes', 'replace'),
    p(
      'Most running shoes last between 500 and 800 kilometres. Replace them when the foam feels flat, the tread is worn smooth, or new aches appear after runs. Keep a simple log so you know how far each pair has gone, and see our ',
      a('guide to building a running habit', '/blog/running-habit'),
      ' for more tips.',
    ),
  ],
};
