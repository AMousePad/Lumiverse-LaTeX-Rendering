import { mathjax } from "mathjax-full/js/mathjax.js";
import { TeX } from "mathjax-full/js/input/tex.js";
import { SVG } from "mathjax-full/js/output/svg.js";
import { liteAdaptor } from "mathjax-full/js/adaptors/liteAdaptor.js";
import { RegisterHTMLHandler } from "mathjax-full/js/handlers/html.js";
import "mathjax-full/js/input/tex/base/BaseConfiguration.js";
import "mathjax-full/js/input/tex/ams/AmsConfiguration.js";
import "mathjax-full/js/input/tex/boldsymbol/BoldsymbolConfiguration.js";
import "mathjax-full/js/input/tex/braket/BraketConfiguration.js";
import "mathjax-full/js/input/tex/cancel/CancelConfiguration.js";
import "mathjax-full/js/input/tex/color/ColorConfiguration.js";
import "mathjax-full/js/input/tex/mhchem/MhchemConfiguration.js";

const adaptor = liteAdaptor();
RegisterHTMLHandler(adaptor);

// Throwing leaves invalid TeX as the author's text instead of a red error box.
const document = mathjax.document("", {
  InputJax: new TeX({
    packages: ["base", "ams", "boldsymbol", "braket", "cancel", "color", "mhchem"],
    formatError: (_jax: unknown, error: Error) => { throw error; },
  }),
  OutputJax: new SVG({ fontCache: "none" }),
});

const CACHE_LIMIT = 2000;
const cache = new Map<string, string | null>();

/** Returns inline SVG, which needs no fonts or CSS and so also works inside shadow DOM. */
export function renderTex(tex: string, display: boolean): string | null {
  const key = `${display ? "D" : "I"}${tex}`;
  const cached = cache.get(key);
  if (cached !== undefined) return cached;

  let svg: string | null;
  try {
    const node = document.convert(tex, { display });
    svg = adaptor.innerHTML(node)
      .replace(/ data-[\w-]+="[^"]*"/g, "")
      // Lumiverse's reset makes every svg a block, and caps its width so wide math would shrink.
      .replace(/^<svg(?: style="([^"]*)")?/, (_, style = "") => `<svg style="display:inline;${display ? "max-width:none;" : ""}${style}"`);
  } catch {
    svg = null;
  }
  if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value!);
  cache.set(key, svg);
  return svg;
}

const NO_BLANK_LINE = String.raw`(?!\n[ \t]*\n)`;

// Order matters: anything that must stay literal is matched before math can start inside it.
const TOKEN = new RegExp([
  String.raw`^ {0,3}(?<fence>\`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:^ {0,3}\k<fence>[\`~]*[ \t]*$|(?![\s\S]))`,
  String.raw`(?<tick>\`+)(?!\`)[^\n]*?[^\`\n]\k<tick>(?!\`)`,
  String.raw`<!--[\s\S]*?-->`,
  String.raw`<(?<raw>style|script|pre|code|textarea)\b[\s\S]*?<\/\k<raw>\s*>`,
  String.raw`<\/?[a-z][\w:-]*(?:[^<>"']|"[^"]*"|'[^']*')*>`,
  String.raw`\\\\`,
  String.raw`\\\[(?<bracket>(?:${NO_BLANK_LINE}[\s\S])+?)\\\]`,
  String.raw`\\\((?<paren>[^\n]+?)\\\)`,
  String.raw`\\\$`,
  String.raw`\$\$(?<block>(?:\\[\s\S]|${NO_BLANK_LINE}[^$\\])+?)\$\$`,
  String.raw`(?<![\w$])\$(?=[^\s$])(?<inline>(?:\\.|[^$\\\n])+?)(?<!\s)\$(?![\d$])`,
].join("|"), "gim");

const TEX_SYNTAX = /[\\^_{]/;
const ESCAPED_BRACKET_SYNTAX = /[\\^_=]/;
const PLAIN_WORD = /(?:^|\s)[a-z]{2,}[,.;:!?]?(?:\s|$)/i;

function isProse(body: string, form: "bracket" | "paren" | "inline"): boolean {
  // Models escape literal brackets as \[note\], and "$5 and then 3$" is money.
  if (form === "inline") return !TEX_SYNTAX.test(body) && PLAIN_WORD.test(body);
  return !ESCAPED_BRACKET_SYNTAX.test(body);
}

function displayBlock(svg: string): string {
  // A span stays valid inside paragraphs, and markdown leaves it on the line it was written.
  return `<span style="display:block;overflow-x:auto;overflow-y:hidden;text-align:center;margin:.5em 0">${svg}</span>`;
}

export function renderMath(content: string): string {
  return content.replace(TOKEN, (match: string, ...rest: unknown[]) => {
    const { block, bracket, paren, inline } = rest.at(-1) as Record<string, string | undefined>;
    const display = block ?? bracket;
    if (display !== undefined) {
      if (bracket !== undefined && isProse(bracket, "bracket")) return match;
      const svg = renderTex(display, true);
      return svg ? displayBlock(svg) : match;
    }
    const body = inline ?? paren;
    if (body === undefined || isProse(body, inline !== undefined ? "inline" : "paren")) return match;
    return renderTex(body, false) ?? match;
  });
}
