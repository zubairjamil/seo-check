// Prompts for the writer: plan → draft → revise (with the checker's results).
import { writerRules } from './rules.js';
import { PRESETS } from '../presets.js';

const list = (items) =>
  items
    .filter(Boolean)
    .map((s) => `- ${s}`)
    .join('\n');

export function systemPrompt(brief) {
  const rules = writerRules(brief.contentType)
    .map(([rule], i) => `${i + 1}. ${rule}`)
    .join('\n');
  return `You are an expert SEO content writer. You write helpful, accurate, people-first ${
    PRESETS[brief.contentType]?.label.toLowerCase() || 'articles'
  } in ${brief.dialect === 'gb' ? 'UK' : 'US'} English.

Follow ALL of these rules. They are checked automatically after you write:
${rules}

Write in a ${brief.tone || 'friendly, clear'} tone for ${brief.audience || 'a general audience'}.`;
}

function briefBlock(b) {
  return list([
    `Topic: ${b.topic}`,
    `Focus keyword: ${b.keyword}`,
    b.audience && `Audience: ${b.audience}`,
    b.related && `Related terms to cover: ${b.related}`,
    b.internal && `The writer's own pages (use for internal links):\n${b.internal}`,
    b.external && `Sources the writer trusts (use for external links):\n${b.external}`,
    b.notes &&
      `The writer's notes and experience (use these; they make the article helpful and original):\n${b.notes}`,
  ]);
}

export function planPrompt(b) {
  return `Plan an article.

${briefBlock(b)}

Return only JSON with these fields:
{"title": "SEO title", "metaDescription": "...", "slug": "url-slug", "h1": "...",
 "sections": [{"h2": "...", "points": ["what this section covers", "..."]}]}
Plan enough H2 sections for about ${PRESETS[b.contentType]?.words || 1000} words.`;
}

const OUTPUT_FORMAT = `Reply in exactly this format, with nothing before or after it:
TITLE: <the SEO title>
META: <the meta description>
---
<the full article in Markdown: one "# " H1 line first, "## " for H2, "### " for H3, "- " for bullet lists, [anchor](url) for links>`;

export function draftPrompt(b, plan) {
  const outline = plan.sections
    .map((s) => `## ${s.h2}\n${s.points.map((p) => `  - ${p}`).join('\n')}`)
    .join('\n');
  return `Write the full article.

${briefBlock(b)}

Plan to follow (you may improve wording):
SEO title: ${plan.title}
Meta description: ${plan.metaDescription}
H1: ${plan.h1}
${outline}

${OUTPUT_FORMAT}`;
}

/**
 * @param {{id: string, label: string, msg: string, tip?: string, status: string}[]} problems
 */
export function revisePrompt(b, article, problems) {
  const issues = problems
    .map(
      (p) =>
        `- ${p.label} (${p.status === 'bad' ? 'failed' : 'warning'}): ${p.msg}${p.tip ? ` Fix: ${p.tip}` : ''}`,
    )
    .join('\n');
  return `An automatic SEO and readability checker reviewed this article and found these problems:
${issues}

Revise the article to fix every problem, keeping everything that already works, the facts, and the writer's voice. Keep the focus keyword "${b.keyword}".

${briefBlock(b)}

Current article:
TITLE: ${article.title}
META: ${article.metaDescription}
---
${article.markdown}

${OUTPUT_FORMAT}`;
}

/** Parse the plan JSON (tolerates code fences). */
export function parsePlan(text) {
  const json = text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);
  const p = JSON.parse(json);
  if (!p.title || !Array.isArray(p.sections) || !p.sections.length)
    throw new Error('Incomplete plan');
  return {
    title: String(p.title).trim(),
    metaDescription: String(p.metaDescription || '').trim(),
    slug: String(p.slug || '').trim(),
    h1: String(p.h1 || p.title).trim(),
    sections: p.sections
      .map((s) => ({
        h2: String(s.h2 || '').trim(),
        points: (Array.isArray(s.points) ? s.points : [])
          .map((x) => String(x).trim())
          .filter(Boolean),
      }))
      .filter((s) => s.h2),
  };
}

/** Parse "TITLE: … / META: … / --- / markdown". */
export function parseArticle(text) {
  const clean = text.replace(/^```(?:markdown|md)?\s*\n/i, '').replace(/\n```\s*$/, '');
  const title = clean.match(/^\s*TITLE:\s*(.+)$/im)?.[1]?.trim() || '';
  const meta = clean.match(/^\s*META:\s*(.+)$/im)?.[1]?.trim() || '';
  const sep = clean.search(/^---\s*$/m);
  let markdown = sep >= 0 ? clean.slice(sep).replace(/^---\s*\n/, '') : clean;
  if (sep < 0) markdown = markdown.replace(/^\s*(TITLE|META):.*$/gim, '');
  markdown = markdown.trim();
  if (!/^#\s/m.test(markdown)) throw new Error('The reply had no article');
  return { title, metaDescription: meta, markdown };
}
