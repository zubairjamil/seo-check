// Markdown / plain text → DOM, built only with createElement + textContent
// (SPEC 6.1, 10). Covers what writers paste: headings, paragraphs, lists,
// links, images, bold/italic/code, blockquotes, code fences, rules and tables.

/**
 * @param {string} md
 * @param {Document} doc  a document to create elements in
 * @returns {HTMLElement} a <div> holding the converted blocks
 */
export function markdownToDom(md, doc) {
  const root = doc.createElement('div');
  const lines = String(md || '')
    .replace(/\r\n?/g, '\n')
    .split('\n');
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }

    const fence = /^\s*```/.exec(line);
    if (fence) {
      const pre = doc.createElement('pre');
      const code = doc.createElement('code');
      const body = [];
      i++;
      while (i < lines.length && !/^\s*```/.test(lines[i])) body.push(lines[i++]);
      i++;
      code.textContent = body.join('\n');
      pre.appendChild(code);
      root.appendChild(pre);
      continue;
    }

    const heading = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line);
    if (heading) {
      const h = doc.createElement('h' + heading[1].length);
      appendInline(h, heading[2], doc);
      root.appendChild(h);
      i++;
      continue;
    }

    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      root.appendChild(doc.createElement('hr'));
      i++;
      continue;
    }

    if (/^\s*>/.test(line)) {
      const quoted = [];
      while (i < lines.length && /^\s*>/.test(lines[i]))
        quoted.push(lines[i++].replace(/^\s*>\s?/, ''));
      const bq = doc.createElement('blockquote');
      for (const child of [...markdownToDom(quoted.join('\n'), doc).childNodes])
        bq.appendChild(child);
      root.appendChild(bq);
      continue;
    }

    if (isTableRow(line) && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const table = doc.createElement('table');
      const head = doc.createElement('thead');
      head.appendChild(tableRow(line, 'th', doc));
      table.appendChild(head);
      i += 2;
      const tbody = doc.createElement('tbody');
      while (i < lines.length && isTableRow(lines[i]))
        tbody.appendChild(tableRow(lines[i++], 'td', doc));
      table.appendChild(tbody);
      root.appendChild(table);
      continue;
    }

    if (listMarker(line)) {
      const [list, next] = parseList(lines, i, doc);
      root.appendChild(list);
      i = next;
      continue;
    }

    const para = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,6}\s|\s*>|\s*```)/.test(lines[i]) &&
      !listMarker(lines[i]) &&
      !(isTableRow(lines[i]) && isTableSeparator(lines[i + 1] || ''))
    ) {
      para.push(lines[i++].trim());
    }
    const p = doc.createElement('p');
    appendInline(p, para.join(' '), doc);
    root.appendChild(p);
  }
  return root;
}

/** Plain text: paragraphs split on blank lines. */
export function plainTextToDom(text, doc) {
  const root = doc.createElement('div');
  for (const chunk of String(text || '')
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)) {
    if (!chunk.trim()) continue;
    const p = doc.createElement('p');
    p.textContent = chunk.trim().replace(/\s*\n\s*/g, ' ');
    root.appendChild(p);
  }
  return root;
}

function listMarker(line) {
  const m = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(line);
  if (!m) return null;
  return { indent: m[1].replace(/\t/g, '    ').length, ordered: /\d/.test(m[2]), text: m[3] };
}

function parseList(lines, start, doc) {
  const first = listMarker(lines[start]);
  const list = doc.createElement(first.ordered ? 'ol' : 'ul');
  let i = start;
  let currentLi = null;
  while (i < lines.length) {
    const m = listMarker(lines[i]);
    if (!m) {
      // Continuation line of the current item.
      if (currentLi && lines[i].trim() && /^\s{2,}/.test(lines[i])) {
        appendInline(currentLi, ' ' + lines[i].trim(), doc);
        i++;
        continue;
      }
      break;
    }
    if (m.indent > first.indent && currentLi) {
      const [nested, next] = parseList(lines, i, doc);
      currentLi.appendChild(nested);
      i = next;
      continue;
    }
    if (m.indent < first.indent || m.ordered !== first.ordered) break;
    currentLi = doc.createElement('li');
    appendInline(currentLi, m.text, doc);
    list.appendChild(currentLi);
    i++;
  }
  return [list, i];
}

function isTableRow(line) {
  return /^\s*\|.*\|\s*$/.test(line);
}
function isTableSeparator(line) {
  return /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(line);
}
function tableRow(line, cellTag, doc) {
  const tr = doc.createElement('tr');
  const cells = line
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|');
  for (const cell of cells) {
    const c = doc.createElement(cellTag);
    appendInline(c, cell.trim(), doc);
    tr.appendChild(c);
  }
  return tr;
}

const INLINE_RE =
  /!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)|\[([^\]]+)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)|`([^`]+)`|\*\*([^*]+)\*\*|__([^_]+)__|\*([^*\s][^*]*)\*|(?<![\p{L}\p{N}])_([^_\s][^_]*)_(?![\p{L}\p{N}])/u;

/** Append inline Markdown as DOM nodes. */
export function appendInline(parent, text, doc) {
  let rest = text;
  while (rest) {
    const m = INLINE_RE.exec(rest);
    if (!m) {
      parent.appendChild(doc.createTextNode(rest));
      break;
    }
    if (m.index > 0) parent.appendChild(doc.createTextNode(rest.slice(0, m.index)));
    if (m[2] !== undefined) {
      const img = doc.createElement('img');
      img.setAttribute('src', m[2]);
      img.setAttribute('alt', m[1]);
      if (m[3]) img.setAttribute('title', m[3]);
      parent.appendChild(img);
    } else if (m[5] !== undefined) {
      const a = doc.createElement('a');
      if (!/^\s*javascript:/i.test(m[5])) a.setAttribute('href', m[5]);
      if (m[6]) a.setAttribute('title', m[6]);
      appendInline(a, m[4], doc);
      parent.appendChild(a);
    } else if (m[7] !== undefined) {
      const code = doc.createElement('code');
      code.textContent = m[7];
      parent.appendChild(code);
    } else {
      const inner = m[8] ?? m[9] ?? m[10] ?? m[11];
      const el = doc.createElement(m[8] !== undefined || m[9] !== undefined ? 'strong' : 'em');
      appendInline(el, inner, doc);
      parent.appendChild(el);
    }
    rest = rest.slice(m.index + m[0].length);
  }
}
