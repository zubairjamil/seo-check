// Tests the LIVE website: `node scripts/check-live.mjs [https://seo.saasnudge.com/]`
//
// 1. What the server sends: pages, redirects, headers, licences, grammar engine.
// 2. The analysis worker exactly as the live page ships it, run in Node with the
//    spec's scenarios (and the grammar engine downloaded from the live site).
// Exit code 1 if anything fails.
import vm from 'node:vm';

const BASE = new URL(process.argv[2] || 'https://seo.saasnudge.com/').href;
let failed = 0;
const ok = (cond, label, detail = '') => {
  console.log(`${cond ? '✓' : '✗'} ${label}${detail ? ` — ${detail}` : ''}`);
  if (!cond) failed++;
};
const get = (path, init) => fetch(new URL(path, BASE), { redirect: 'manual', ...init });
const fresh = (path) => `${path}?v=${Date.now()}`;

// ---------- 1. server ----------
console.log(`\nServer: ${BASE}`);
const pageRes = await get(fresh(''));
const html = await pageRes.text();
ok(
  pageRes.status === 200,
  'page loads',
  `HTTP ${pageRes.status}, ${Math.round(html.length / 1024)} KB`,
);
ok(!pageRes.headers.get('set-cookie'), 'no cookies set');
ok(/<title>[^<]*SEO Checker/i.test(html), 'page title');
ok(/wasm-unsafe-eval/.test(html), 'security policy allows the grammar engine');
ok(
  /id="device-note"/.test(html) && !/class="[^"]*(cookie|consent|gdpr)/i.test(html),
  'device note present, blocker-safe names',
);

const writer = await get(fresh('writer/'));
const writerHtml = await writer.text();
ok(
  writer.status === 200 && /AI SEO Writer/.test(writerHtml),
  'AI writer page loads',
  `HTTP ${writer.status}`,
);
ok(
  /connect-src[^;]*https:/.test(writerHtml) && !/connect-src[^;]*https:/.test(html),
  'only the writer page may call AI providers',
);

const http = await fetch(BASE.replace('https:', 'http:'), { redirect: 'manual' });
ok(
  [301, 302, 308].includes(http.status) && /^https:/.test(http.headers.get('location') || ''),
  'http redirects to https',
  `${http.status}`,
);

for (const [path, type] of [
  ['robots.txt', /text\/plain/],
  ['sitemap.xml', /xml/],
  ['og-image.jpg', /image\/jpeg/],
  ['THIRD_PARTY_LICENSES.md', /text\/plain/],
]) {
  const r = await get(path);
  ok(
    r.status === 200 && type.test(r.headers.get('content-type') || ''),
    path,
    `${r.status} ${r.headers.get('content-type')}`,
  );
}
const lic = await (await get('THIRD_PARTY_LICENSES.md')).text();
ok(
  /Apache License/.test(lic) && /UK Advanced Cryptics Dictionary/.test(lic),
  'licences include Apache-2.0 and the dictionary notices',
);

const engine = await get('grammar-engine-3.2.0.wasm', {
  headers: { 'accept-encoding': 'br, gzip' },
});
const engineBytes = Buffer.from(await engine.arrayBuffer());
ok(
  engine.status === 200 && engine.headers.get('content-type') === 'application/wasm',
  'grammar engine served as WASM',
);
ok(
  /immutable/.test(engine.headers.get('cache-control') || ''),
  'grammar engine cached for a year',
  engine.headers.get('cache-control'),
);
ok(
  Boolean(engine.headers.get('content-encoding')),
  'grammar engine compressed',
  engine.headers.get('content-encoding') || 'none',
);

// ---------- 2. the live worker ----------
console.log('\nAnalysis (the live page’s own worker code):');
const end = html.indexOf('`,n=typeof self<`u`&&self.Blob&&new Blob([');
let k = end - 1;
for (;;) {
  k = html.lastIndexOf('`', k - 1);
  let bs = 0;
  for (let m = k - 1; html[m] === '\\'; m--) bs++;
  if (k < 0 || (bs % 2 === 0 && html[k - 1] === '=')) break;
}
ok(end > 0 && k > 0, 'worker found in the page');
const workerCode = new Function(`return \`${html.slice(k + 1, end)}\``)();

const out = [];
const self = { postMessage: (m) => out.push(m), location: { href: 'blob:live' } };
const ctx = vm.createContext({
  self,
  console,
  URL,
  Blob,
  fetch,
  WebAssembly,
  setTimeout,
  clearTimeout,
  TextDecoder,
  TextEncoder,
  performance,
  Response,
  Request,
  Headers,
  structuredClone,
  queueMicrotask,
  Intl,
  FinalizationRegistry,
  WeakRef,
  crypto: globalThis.crypto,
});
let t = performance.now();
vm.runInContext(workerCode, ctx);
ok(
  performance.now() - t < 500,
  'dictionaries load in under 0.5 s',
  `${Math.round(performance.now() - t)} ms`,
);

let id = 0;
const analyse = async (doc, inputs = {}, extra = {}) => {
  const req = {
    id: ++id,
    doc,
    inputs: { language: 'en', ...inputs },
    userWords: [],
    grammar: false,
    ...extra,
  };
  await self.onmessage({ data: req });
  return out.filter((m) => m.id === req.id).at(-1).analysis;
};
const para = (s) => ({ type: 'paragraph', content: [{ type: 'text', text: s }] });
const doc = (...p) => ({ type: 'doc', content: p.map(para) });
const words = (s, n) => {
  const w = s.split(' ');
  return Array.from({ length: n }, (_, i) => w[i % w.length]).join(' ') + '.';
};
const status = (a, id) => a.checks.find((c) => c.id === id);

let a = await analyse(doc(words('Blorp fnark zib wex qorm plint', 60)));
ok(
  a.scores.readability.value === 20 &&
    status(a, 'spelling').status === 'bad' &&
    a.fixFirst[0].id === 'spelling',
  'broken text: capped at 20, spelling first',
  `Readability ${a.scores.readability.value}`,
);

a = await analyse(
  doc(
    words(
      'Coffee blue running quickly table jump green window happy river bright music chair cloud orange dance',
      60,
    ),
  ),
);
ok(
  a.scores.readability.value <= 50 && status(a, 'natural-sentences').status === 'bad',
  'word salad: Readability ≤ 50',
  `${a.scores.readability.value}`,
);

const sampleRes = html.includes('Try it with a sample article');
const good = doc(
  'Cold brew coffee is one of the easiest drinks you can make at home. You only need coarse coffee grounds, cold water, a large jar and a little patience. Because the coffee never touches hot water, the result tastes smooth and less bitter than a regular cup.',
  'Start by measuring one part coffee to four parts water. Stir the grounds gently so that every bit is wet, then cover the jar and leave it in the fridge for twelve to eighteen hours. A longer steep gives a stronger flavour, so taste it as you go and stop when you like it.',
  'When the coffee is ready, pour it through a fine strainer or a paper filter. This step takes a few minutes, but it keeps the drink clear and free of grit. What you have now is a concentrate, which means you should mix it with water or milk before you drink it.',
);
a = await analyse(good);
ok(
  ['spelling', 'natural-sentences'].every((c) => status(a, c).status === 'good') &&
    !a.scores.readability.cap,
  'good article: checks pass, no cap',
  `Readability ${a.scores.readability.value}`,
);
ok(sampleRes, 'sample-article button present');

a = await analyse(doc('یہ ایک بہت اچھا مضمون ہے جو آپ کی مدد کرے گا۔ '.repeat(10)), {
  language: 'auto',
});
ok(
  ['spelling', 'natural-sentences', 'grammar'].every((c) => status(a, c).status === 'skip') &&
    !a.scores.readability.cap,
  'Urdu: skipped, no cap',
);

a = await analyse(
  doc(words('Blorp fnark zib wex qorm plint', 60)),
  {},
  { userWords: ['blorp', 'fnark', 'zib', 'wex', 'qorm', 'plint'] },
);
ok(status(a, 'spelling').status === 'good', 'Add to my words stops the flags');

const big = doc(
  ...Array.from({ length: 20 }, () =>
    words(
      'The barista pours a smooth espresso shot and the team reviews the notes before lunch so that everyone knows the plan',
      150,
    ),
  ),
);
t = performance.now();
a = await analyse(big);
ok(
  performance.now() - t < 500,
  `${a.stats.words.toLocaleString('en-US')}-word article in under 0.5 s`,
  `${Math.round(performance.now() - t)} ms`,
);

await self.onmessage({
  data: {
    type: 'grammar-engine',
    bytes: engineBytes.buffer.slice(
      engineBytes.byteOffset,
      engineBytes.byteOffset + engineBytes.length,
    ),
  },
});
ok(
  out.find((m) => m.type === 'grammar-state')?.state === 'ready',
  'grammar engine from the live site starts',
);
const g = doc(
  'You should of used a hour of time. ' +
    words(
      'The team will review the notes and share them with you in the morning so we can plan the next steps',
      60,
    ),
);
await analyse(g, {}, { grammar: true });
await new Promise((r) => setTimeout(r, 1500));
a = out.filter((m) => m.id === id).at(-1).analysis;
const issues = status(a, 'grammar').details?.issues || [];
ok(
  issues.some((i) => i.suggestion === 'should have') && status(a, 'spelling').status === 'good',
  'grammar: finds “should of”, no duplicate spelling issue',
  issues.map((i) => `${i.problem}→${i.suggestion}`).join(', '),
);

console.log(failed ? `\n${failed} check(s) FAILED` : '\nAll live checks passed.');
process.exit(failed ? 1 : 0);
