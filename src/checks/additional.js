import { good, warn, bad, skip, fmt, pct, listUpTo, classifyLink, where } from './helpers.js';
import { createMatcher } from '../text/keyword.js';

const GROUP = 'Additional';

export const additionalChecks = [
  {
    id: 'kw-in-subheadings',
    label: 'Focus keyword in subheadings',
    tier: 'recommended',
    evidence: 'best-practice',
    source: 'rankmath',
    needsKeyword: true,
    run: ({ content, keyword }) => {
      const subs = content.headings.filter((h) => h.level >= 2 && h.level <= 4 && h.text);
      if (!subs.length) return skip('No H2–H4 subheadings yet.');
      const withKw = subs.filter((h) => keyword.forms(h.text).count > 0);
      const share = withKw.length / subs.length;
      if (withKw.length === 0) {
        return warn(
          'The focus keyword is not in any H2–H4 subheading.',
          'Use the keyword (or a form of it) in at least one subheading where it fits.',
        );
      }
      if (share > 0.75) {
        return warn(
          `The focus keyword is in ${withKw.length} of ${subs.length} subheadings (${Math.round(share * 100)}%).`,
          'That reads as repetitive. Vary your subheadings and use related words.',
          {
            items: withKw.map((h) => where(h, `H${h.level}`)),
          },
        );
      }
      return good(`The focus keyword is in ${withKw.length} of ${subs.length} subheadings.`);
    },
  },
  {
    id: 'kw-in-alt',
    label: 'Focus keyword in image alt text',
    tier: 'recommended',
    evidence: 'best-practice',
    source: 'images',
    needsKeyword: true,
    appliesTo: (a) => a.images.length > 0,
    skipMsg: 'No images in the content.',
    run: ({ images, keyword }) =>
      images.some((i) => i.alt && keyword.forms(i.alt).count > 0)
        ? good('At least one image’s alt text contains the focus keyword.')
        : warn(
            'No image alt text contains the focus keyword.',
            'Where it truly describes the image, use the keyword in one alt text.',
          ),
  },
  {
    id: 'kw-density',
    label: 'Keyword density',
    tier: 'recommended',
    evidence: 'best-practice',
    source: 'spam',
    needsKeyword: true,
    run: ({ density, keywordUses, text }) => {
      if (!text.wordCount) return skip('There is no content yet.');
      const d = Math.round(density * 100) / 100;
      const msg = `Keyword density ${pct(d)} (${keywordUses} use${keywordUses === 1 ? '' : 's'} in ${fmt(text.wordCount)} words).`;
      const sweetSpot =
        'Rank Math gives full marks at 1–1.5%, but Google doesn’t use density: write naturally.';
      if (keywordUses === 0) {
        // Already a Critical failure in kw-in-content; low density is never bad (Google).
        return warn(
          `${msg} The focus keyword isn’t used.`,
          'Use the keyword where it fits naturally.',
        );
      }
      if (density > 3) {
        return bad(
          `${msg} This looks like keyword stuffing.`,
          'Google’s spam policies count excessive repetition as keyword stuffing. Replace some uses with pronouns or related words.',
          { evidence: 'google', value: d },
        );
      }
      if (density > 2.5)
        return warn(
          `${msg} That’s high.`,
          'Replace a few uses with related words so the text reads naturally.',
          { value: d },
        );
      if (density < 0.5)
        return warn(
          `${msg} That’s low.`,
          `Use the keyword a little more where it fits. ${sweetSpot}`,
          { value: d },
        );
      return good(msg, { tip: sweetSpot, value: d });
    },
  },
  {
    id: 'url-length',
    label: 'URL length',
    tier: 'recommended',
    evidence: 'best-practice',
    source: 'rankmath',
    run: ({ url }) => {
      if (!url) return skip('Add the page URL to run this check.');
      const full = `${url.protocol}//${url.host}${url.pathname}`;
      const n = full.length;
      const msg = `The URL is ${n} characters long.`;
      if (n <= 75) return good(msg, { value: n });
      if (n <= 115)
        return warn(msg, 'Shorten the slug to its main words. Aim for 75 characters or fewer.', {
          value: n,
        });
      return bad(msg, 'This URL is very long. Use a short slug with only the main words.', {
        value: n,
      });
    },
  },
  {
    id: 'internal-links',
    label: 'Internal links',
    tier: 'important',
    evidence: 'google',
    source: 'links',
    run: ({ links, url, text }) => {
      const internal = links.filter((l) => classifyLink(l.href, url) === 'internal');
      const need = text.wordCount < 600 ? 1 : 2;
      const n = internal.length;
      const hint = url ? '' : ' Add the page URL so links to your own domain count as internal.';
      if (n >= need) return good(`${n} internal link${n === 1 ? '' : 's'}.`);
      if (n === 1)
        return warn(
          '1 internal link.',
          `Link to at least ${need} related pages on your site with descriptive anchor text.${hint}`,
        );
      return bad(
        'No internal links.',
        `Link to related pages on your own site. Google finds and understands pages through links.${hint}`,
      );
    },
  },
  {
    id: 'external-links',
    label: 'External links',
    tier: 'recommended',
    evidence: 'best-practice',
    source: 'links',
    run: ({ links, url }) => {
      const n = links.filter((l) => classifyLink(l.href, url) === 'external').length;
      return n >= 1
        ? good(`${n} external link${n === 1 ? '' : 's'}.`)
        : warn('No external links.', 'Link to a trustworthy source that supports what you say.');
    },
  },
  {
    id: 'dofollow-external',
    label: 'At least one followed external link',
    tier: 'tip',
    evidence: 'google',
    source: 'links',
    appliesTo: (a) => a.links.some((l) => classifyLink(l.href, a.url) === 'external'),
    skipMsg: 'No external links.',
    run: ({ links, url }) => {
      const external = links.filter((l) => classifyLink(l.href, url) === 'external');
      const followed = external.filter((l) => !/\b(nofollow|sponsored|ugc)\b/i.test(l.rel || ''));
      return followed.length
        ? good(`${followed.length} of ${external.length} external links are followed.`)
        : warn(
            'Every external link is nofollow, sponsored or ugc.',
            'Google says to use nofollow only for sources you don’t trust or paid links, not for every external link.',
          );
    },
  },
  {
    id: 'topic-coverage',
    label: 'Related terms covered',
    tier: 'important',
    evidence: 'best-practice',
    source: 'starter',
    appliesTo: (a) => a.inputs.relatedTerms.length > 0,
    skipMsg: 'Add related terms (one per line) to check topic coverage.',
    run: ({ inputs, text, content, language }) => {
      const sentences = [
        ...text.sentences.map((s) => s.text),
        ...content.headings.map((h) => h.text),
      ];
      const covered = [];
      const missing = [];
      for (const term of inputs.relatedTerms) {
        const m = createMatcher(term.replace(/[?!.]+$/, ''), { isEnglish: language.isEnglish });
        const found =
          text.proseBlocks.some(({ block }) => m.forms(block.proseText).count > 0) ||
          content.headings.some((h) => m.forms(h.text).count > 0) ||
          sentences.some((s) => m.inSentence(s));
        (found ? covered : missing).push(term);
      }
      const share = covered.length / inputs.relatedTerms.length;
      const msg = `${covered.length} of ${inputs.relatedTerms.length} related terms covered (${Math.round(share * 100)}%).`;
      const tip = missing.length ? `Not covered yet: ${listUpTo(missing, 8)}.` : undefined;
      if (share >= 0.7) return good(missing.length ? `${msg} ${tip}` : msg, { value: share });
      if (share >= 0.4) return warn(msg, tip, { value: share });
      return bad(msg, tip, { value: share });
    },
  },
  {
    id: 'kw-history',
    label: 'Focus keyword not analysed before on this device',
    tier: 'tip',
    evidence: 'best-practice',
    source: 'rankmath',
    needsKeyword: true,
    run: ({ inputs }) => {
      if (!inputs.keywordSeenOn)
        return good('You haven’t analysed this keyword on this device before.');
      const d = new Date(inputs.keywordSeenOn);
      const when = Number.isNaN(d.getTime())
        ? 'before'
        : `on ${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`;
      return warn(
        `You analysed this keyword on this device ${when}.`,
        'If it was for another page, give each page its own focus keyword so they don’t compete. This only knows this device’s history.',
      );
    },
  },
].map((c) => ({ ...c, group: GROUP, score: 'seo' }));
