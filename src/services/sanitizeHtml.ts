/**
 * Allow-list cleaner for rich step texts (captions EN/RU, end-screen items, player labels).
 *
 * Imported guides are other people's files: a caption like `<img src=x onerror=...>` must not run code
 * in GuideCast or in a player we export. Only simple formatting survives: b, strong, i, em, u, s, code,
 * br, span, sub, sup, small, mark, kbd, and links (a) with http/https/mailto. All attributes are dropped
 * except a safe href on links. Script-like elements are removed with their content; any other unknown
 * tag is unwrapped (its text stays). Text without "<" is returned unchanged, so plain captions and
 * entities keep their exact form.
 *
 * Parsing uses DOMParser: that document has no scripting and loads no images, so nothing fires while
 * we read the markup.
 *
 * IMPORTANT: this function is also inlined into the exported HTML player via `.toString()`
 * (importerExporter.ts). Keep it self-contained: no imports, no outer constants, no helpers outside it,
 * and never write the closing script tag as one literal.
 */
export function sanitizeRichText(input: unknown): string {
  const html = input === null || input === undefined ? '' : String(input);
  if (html.indexOf('<') === -1) return html;

  const KEEP: Record<string, 1> = {
    b: 1, strong: 1, i: 1, em: 1, u: 1, s: 1, code: 1, br: 1, span: 1,
    sub: 1, sup: 1, small: 1, mark: 1, kbd: 1, a: 1,
  };
  const DROP: Record<string, 1> = {
    script: 1, style: 1, iframe: 1, frame: 1, frameset: 1, object: 1, embed: 1, applet: 1,
    template: 1, noscript: 1, noembed: 1, noframes: 1, xmp: 1, svg: 1, math: 1, textarea: 1,
    select: 1, option: 1, title: 1, head: 1, link: 1, meta: 1, base: 1, input: 1, button: 1,
    audio: 1, video: 1, canvas: 1, img: 1, picture: 1, source: 1, portal: 1,
  };
  const BLOCK: Record<string, 1> = {
    p: 1, div: 1, li: 1, tr: 1, h1: 1, h2: 1, h3: 1, h4: 1, h5: 1, h6: 1, blockquote: 1, pre: 1,
  };
  // Text needs only & and < escaped (">" and quotes stay as typed, so captions keep their form in the editor);
  // attribute values also get the quote.
  const escText = (s: string) => s.split('&').join('&amp;').split('<').join('&lt;');
  const esc = (s: string) => escText(s).split('>').join('&gt;').split('"').join('&quot;');

  let body: any;
  try {
    body = new DOMParser().parseFromString('<!DOCTYPE html><html><body>' + html, 'text/html').body;
  } catch (e) {
    return esc(html);
  }
  if (!body) return esc(html);

  const walk = (parent: any, depth: number): string => {
    let out = '';
    const kids = parent.childNodes;
    for (let k = 0; k < kids.length; k++) {
      const n = kids[k];
      if (n.nodeType === 3) {
        out += escText(n.nodeValue || '');
        continue;
      }
      if (n.nodeType !== 1 || depth > 200) continue;
      const tag = String(n.nodeName || '').toLowerCase();
      if (DROP[tag]) continue;
      if (!KEEP[tag]) {
        out += walk(n, depth + 1);
        if (BLOCK[tag] && k < kids.length - 1) out += '<br>';
        continue;
      }
      if (tag === 'br') {
        out += '<br>';
        continue;
      }
      let open = '<' + tag + '>';
      if (tag === 'a') {
        // Control characters and spaces are removed before the check, as browsers do with "java\tscript:".
        const href = String(n.getAttribute('href') || '').replace(/[\u0000- \u007f-\u009f]+/g, '');
        open = /^(https?:|mailto:)/i.test(href)
          ? '<a href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">'
          : '<a>';
      }
      out += open + walk(n, depth + 1) + '</' + tag + '>';
    }
    return out;
  };
  return walk(body, 0);
}
