import { DOMParser } from '@xmldom/xmldom';
import type { Element } from '@xmldom/xmldom';

export interface OutlineNode { name: string; start: number; end: number; selectionEnd: number; children: OutlineNode[] }

export class SvgOutlineParser {
  parse(source: string): OutlineNode[] {
    try {
      if (/<!DOCTYPE|<!ENTITY/i.test(source)) return [];
      const document = new DOMParser({ onError: (_level, message) => { throw new Error(message); } }).parseFromString(source, 'image/svg+xml');
      const root = document.documentElement;
      if (!root || root.localName !== 'svg') return [];
      const starts = [0];
      for (let i = 0; i < source.length; i++) if (source[i] === '\n') starts.push(i + 1);
      const build = (element: Element): OutlineNode => {
        const line = element.lineNumber ?? 1, column = element.columnNumber ?? 1;
        const start = (starts[line - 1] ?? 0) + column - 1;
        if (source[start] !== '<') throw new Error('invalid source position');
        const nameEnd = start + 1 + element.tagName.length;
        const children = Array.from(element.childNodes).filter(n => n.nodeType === 1).map(n => build(n as Element));
        // Scan an opening tag while respecting quoted attribute values.
        let pos = nameEnd, quote = '';
        for (; pos < source.length; pos++) {
          const char = source[pos];
          if (quote) { if (char === quote) quote = ''; }
          else if (char === '"' || char === "'") quote = char;
          else if (char === '>') break;
        }
        if (pos >= source.length) throw new Error('incomplete tag');
        let end = pos + 1;
        if (!/\/\s*>$/.test(source.slice(start, end))) {
          const closing = `</${element.tagName}`;
          const from = children.length ? children[children.length - 1].end : end;
          const close = source.indexOf(closing, from);
          if (close < 0) throw new Error('missing closing tag');
          end = source.indexOf('>', close) + 1;
          if (!end) throw new Error('incomplete closing tag');
        }
        const id = element.getAttribute('id');
        return { name: element.tagName + (id ? `#${id}` : ''), start, end, selectionEnd: nameEnd, children };
      };
      return [build(root)];
    } catch { return []; }
  }
}
