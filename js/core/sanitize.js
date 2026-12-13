/**
 * Safe HTML escaping and lightweight markdown renderer.
 * Never executes raw user/patch HTML; all interpolated strings go through escapeHtml().
 */
export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderInlineMd(text) {
  let s = escapeHtml(text);
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  // Evidence tags [A], [B], [C], [P]
  s = s.replace(/\[(A|B|C|P)\]/g, '<span class="ev-tag ev-$1">[$1]</span>');
  return s;
}

export function renderMarkdownSafe(md) {
  const lines = String(md ?? '').split(/\r?\n/);
  const out = [];
  let inList = null;
  let inCode = false;
  let codeBuf = [];
  let inTable = false;
  let tableRows = [];

  const flushList = () => {
    if (inList) {
      out.push(`</${inList}>`);
      inList = null;
    }
  };

  const flushTable = () => {
    if (!inTable || !tableRows.length) return;
    let html = '<div class="table-wrap"><table><thead><tr>';
    for (const cell of tableRows[0]) html += `<th scope="col">${renderInlineMd(cell)}</th>`;
    html += '</tr></thead><tbody>';
    for (let r = 1; r < tableRows.length; r++) {
      html += '<tr>';
      for (const cell of tableRows[r]) html += `<td>${renderInlineMd(cell)}</td>`;
      html += '</tr>';
    }
    html += '</tbody></table></div>';
    out.push(html);
    inTable = false;
    tableRows = [];
  };

  for (const line of lines) {
    if (line.startsWith('```')) {
      flushList();
      flushTable();
      if (!inCode) {
        inCode = true;
        codeBuf = [];
      } else {
        out.push(`<pre><code>${escapeHtml(codeBuf.join('\n'))}</code></pre>`);
        inCode = false;
      }
      continue;
    }
    if (inCode) {
      codeBuf.push(line);
      continue;
    }
    const trimmed = line.trim();
    if (!trimmed) {
      flushList();
      flushTable();
      continue;
    }
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      flushList();
      const cells = trimmed.slice(1, -1).split('|').map((c) => c.trim());
      if (cells.every((c) => /^:?-{2,}:?$/.test(c))) continue;
      inTable = true;
      tableRows.push(cells);
      continue;
    } else {
      flushTable();
    }
    if (/^---+$/.test(trimmed)) {
      flushList();
      out.push('<hr>');
      continue;
    }
    const hm = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (hm) {
      flushList();
      const lvl = Math.min(4, hm[1].length + 1); // Keep single page <h1>
      out.push(`<h${lvl}>${renderInlineMd(hm[2])}</h${lvl}>`);
      continue;
    }
    if (trimmed.startsWith('>')) {
      flushList();
      out.push(`<blockquote>${renderInlineMd(trimmed.replace(/^>\s?/, ''))}</blockquote>`);
      continue;
    }
    const ul = trimmed.match(/^[-*]\s+(.+)$/);
    if (ul) {
      if (inList !== 'ul') {
        flushList();
        inList = 'ul';
        out.push('<ul>');
      }
      out.push(`<li>${renderInlineMd(ul[1])}</li>`);
      continue;
    }
    const ol = trimmed.match(/^\d+\.\s+(.+)$/);
    if (ol) {
      if (inList !== 'ol') {
        flushList();
        inList = 'ol';
        out.push('<ol>');
      }
      out.push(`<li>${renderInlineMd(ol[1])}</li>`);
      continue;
    }
    flushList();
    out.push(`<p>${renderInlineMd(trimmed)}</p>`);
  }
  flushList();
  flushTable();
  return out.join('\n');
}

export function clearAndSetHtml(el, html) {
  // Always ensure caller passed sanitized HTML built via escapeHtml/renderMarkdownSafe
  el.replaceChildren();
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  el.appendChild(tpl.content);
}
