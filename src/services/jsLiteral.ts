/**
 * Safe parser for JS object/array literals found in imported guide files.
 * Nothing from the file is executed: only data syntax is accepted
 * (objects, arrays, strings in '', "" and `` without ${}, numbers, true/false/null/undefined,
 * unquoted keys, trailing commas, // and /* *\/ comments). Anything else (calls, variables,
 * operators, spreads) makes the whole literal unreadable and the function returns null.
 */

class LiteralError extends Error {}

const ID_START = /[A-Za-z_$]/;
const ID_PART = /[A-Za-z0-9_$]/;

export function parseJsLiteral(src: string): unknown {
  let p = 0;
  const n = src.length;
  // Cached position of the next backslash, so long base64 strings are scanned with indexOf only once.
  let nextBackslash = -2;
  let nextTemplateExpr = -2;

  const fail = (): never => {
    throw new LiteralError('Unsupported literal at ' + p);
  };

  const skipSpace = () => {
    while (p < n) {
      const c = src.charCodeAt(p);
      if (c === 32 || c === 9 || c === 10 || c === 13 || c === 0xa0 || c === 0xfeff || c === 0x2028 || c === 0x2029 || c === 11 || c === 12) {
        p++;
      } else if (c === 47 /* / */ && src.charCodeAt(p + 1) === 47) {
        const nl = src.indexOf('\n', p + 2);
        p = nl === -1 ? n : nl + 1;
      } else if (c === 47 && src.charCodeAt(p + 1) === 42 /* * */) {
        const end = src.indexOf('*/', p + 2);
        if (end === -1) fail();
        p = end + 2;
      } else {
        break;
      }
    }
  };

  const hex = (len: number): number => {
    const h = src.substr(p, len);
    if (h.length !== len || !/^[0-9a-fA-F]+$/.test(h)) fail();
    p += len;
    return parseInt(h, 16);
  };

  const readEscape = (): string => {
    // p is just after the backslash
    const c = src[p++];
    switch (c) {
      case 'n': return '\n';
      case 't': return '\t';
      case 'r': return '\r';
      case 'b': return '\b';
      case 'f': return '\f';
      case 'v': return '\v';
      case '0':
        if (/[0-9]/.test(src[p] || '')) fail();
        return '\0';
      case 'x': return String.fromCharCode(hex(2));
      case 'u': {
        if (src[p] === '{') {
          const end = src.indexOf('}', p);
          if (end === -1) fail();
          const h = src.slice(p + 1, end);
          if (!/^[0-9a-fA-F]{1,6}$/.test(h)) fail();
          const cp = parseInt(h, 16);
          if (cp > 0x10ffff) fail();
          p = end + 1;
          return String.fromCodePoint(cp);
        }
        return String.fromCharCode(hex(4));
      }
      case '\r':
        if (src[p] === '\n') p++;
        return '';
      case '\n':
      case ' ':
      case ' ':
        return '';
      case undefined:
        return fail();
      default:
        return c;
    }
  };

  const readString = (): string => {
    const q = src[p++];
    let out = '';
    let start = p;
    for (;;) {
      const qi = src.indexOf(q, p);
      if (qi === -1) fail();
      if (nextBackslash !== -1 && nextBackslash < p) nextBackslash = src.indexOf('\\', p);
      if (q === '`') {
        if (nextTemplateExpr !== -1 && nextTemplateExpr < p) nextTemplateExpr = src.indexOf('${', p);
        const tpl = nextTemplateExpr;
        if (tpl !== -1 && tpl < qi && (nextBackslash === -1 || tpl < nextBackslash)) fail();
      }
      if (nextBackslash === -1 || nextBackslash > qi) {
        out += src.slice(start, qi);
        p = qi + 1;
        return out;
      }
      out += src.slice(start, nextBackslash);
      p = nextBackslash + 1;
      out += readEscape();
      start = p;
    }
  };

  const readNumber = (): number => {
    const m = /^[+-]?(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|Infinity|(?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:[eE][+-]?\d+)?)/.exec(
      src.slice(p, p + 64)
    );
    if (!m) fail();
    const text = m![0];
    p += text.length;
    const sign = text[0] === '-' ? -1 : 1;
    const body = text.replace(/^[+-]/, '').replace(/_/g, '');
    let v: number;
    if (body === 'Infinity') v = Infinity;
    else if (/^0[xXbBoO]/.test(body)) v = Number(body);
    else v = parseFloat(body);
    if (Number.isNaN(v)) fail();
    return sign * v;
  };

  const readIdent = (): string => {
    const s = p;
    if (!ID_START.test(src[p] || '')) fail();
    p++;
    while (p < n && ID_PART.test(src[p])) p++;
    return src.slice(s, p);
  };

  const readValue = (depth: number): unknown => {
    if (depth > 500) fail();
    skipSpace();
    const c = src[p];
    if (c === '{') return readObject(depth);
    if (c === '[') return readArray(depth);
    if (c === '"' || c === "'" || c === '`') return readString();
    if (c === '-' || c === '+' || c === '.' || (c >= '0' && c <= '9')) return readNumber();
    if (c !== undefined && ID_START.test(c)) {
      const id = readIdent();
      if (id === 'true') return true;
      if (id === 'false') return false;
      if (id === 'null') return null;
      if (id === 'undefined') return undefined;
      if (id === 'NaN') return NaN;
      if (id === 'Infinity') return Infinity;
    }
    return fail();
  };

  const readArray = (depth: number): unknown[] => {
    p++; // [
    const arr: unknown[] = [];
    for (;;) {
      skipSpace();
      if (src[p] === ']') { p++; return arr; }
      if (src[p] === ',') { p++; arr.push(undefined); continue; } // hole: [1,,2]
      arr.push(readValue(depth + 1));
      skipSpace();
      if (src[p] === ',') { p++; continue; }
      if (src[p] === ']') { p++; return arr; }
      fail();
    }
  };

  const readObject = (depth: number): Record<string, unknown> => {
    p++; // {
    const obj: Record<string, unknown> = {};
    for (;;) {
      skipSpace();
      if (src[p] === '}') { p++; return obj; }
      let key: string;
      const c = src[p];
      if (c === '"' || c === "'") key = readString();
      else if (c === '`') key = fail();
      else if (c === '-' || c === '.' || (c >= '0' && c <= '9')) key = String(readNumber());
      else key = readIdent();
      skipSpace();
      if (src[p] !== ':') fail();
      p++;
      const v = readValue(depth + 1);
      // Same as a JS literal: "__proto__": value would set the prototype; keep it as a plain own key instead.
      Object.defineProperty(obj, key, { value: v, enumerable: true, writable: true, configurable: true });
      skipSpace();
      if (src[p] === ',') { p++; continue; }
      if (src[p] === '}') { p++; return obj; }
      fail();
    }
  };

  try {
    const value = readValue(0);
    skipSpace();
    if (p !== n) return null;
    return value;
  } catch {
    // LiteralError, or RangeError from a malformed code point: the literal is not plain data.
    return null;
  }
}
