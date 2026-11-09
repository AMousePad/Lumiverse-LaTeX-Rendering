import { describe, expect, test } from "bun:test";
import { renderMath, renderTex } from "../src/math";

const rendered = (text: string) => renderMath(text).includes("<svg");

describe("delimiters", () => {
  test.each([
    "$x$", "($\\sum$)", "a $\\mathbb{R}^D$ b", "$$\\frac{\\pi^2}{4} - 2$$", "$$\nx\n$$",
    "\\(x^2\\)", "\\[x = 1\\]", "$\\int_0^{\\pi/2} x^2 \\cos(x)\\,dx$", "$\\{a\\}$", "$a\\$b$",
    "$2 + 2$",
  ])("renders %s", text => expect(rendered(text)).toBe(true));

  test.each([
    "It cost $5 and then $10", "$100-$200", "US$, CA$", "\\$x\\$", "$5 and you have 5$",
    "`$x$`", "```\n$x$\n```", "<code>$x$</code>", "<style>a{b:$x$}</style>", '<div title="$x$">',
    "\\[note\\]", "\\(aside\\)", "$$ unterminated", "$ x $", "\\\\(x^2\\\\)",
  ])("leaves %s alone", text => expect(renderMath(text)).toBe(text));

  test("does not run math across a blank line", () => {
    expect(rendered("$$ a\n\nb $$")).toBe(false);
    expect(rendered("\\[ a = 1\n\nb \\]")).toBe(false);
  });

  test("renders math between HTML tags", () => {
    const out = renderMath('<div style="color:red"><em>$x$</em></div>');
    expect(out).toStartWith('<div style="color:red"><em><svg');
    expect(out).toEndWith("</svg></em></div>");
  });
});

describe("output", () => {
  test("invalid TeX stays as written", () => {
    expect(renderMath("$\\notacommand$")).toBe("$\\notacommand$");
    expect(renderMath("$\\frac{a$")).toBe("$\\frac{a$");
  });

  test("markdown has nothing to process in the SVG", () => {
    const svg = renderTex("\\sup_{f_0 \\in \\mathcal{H}} a * b \\| \"c\" \\text{d_e}", true)!;
    expect(svg).toStartWith("<svg");
    expect(svg).not.toContain("\n");
    expect(svg).not.toMatch(/>[^<]+</);
    expect(svg).not.toContain("{{");
    expect(svg).not.toContain("data-");
    expect(svg).toContain("currentColor");
  });

  test.each(["x", "T", "1", "\\pi", "\\frac{a}{b}"])("%s overrides the host's block svg reset", tex => {
    for (const display of [false, true]) {
      const svg = renderTex(tex, display)!;
      expect(svg).toStartWith('<svg style="display:inline;');
      expect(svg.match(/<svg[^>]*>/)![0].match(/ style=/g)).toHaveLength(1);
      expect(svg.includes("max-width:none")).toBe(display);
    }
  });

  test("display math stays on one line", () => {
    const out = renderMath("before\n\n$$\nx\n$$\n\nafter");
    expect(out).toStartWith('before\n\n<span style="display:block');
    expect(out).toEndWith("</span>\n\nafter");
    expect(out.split("\n")).toHaveLength(5);
  });

  test("the formulas from a real chat all render", () => {
    for (const tex of [
      "\\Delta u = \\frac{\\partial u}{\\partial t}",
      "\\mathcal{M} \\subset \\mathbb{R}^D",
      "X_1, \\dots, X_n \\stackrel{\\text{i.i.d.}}{\\sim} \\mathbb{P}",
      "\\sup_{f_0 \\in \\mathcal{H}^\\beta(\\mathcal{M})} \\mathbb{P}\\left( \\|\\hat{f}_n - f_0\\|_{L_2(\\mathbb{P}_n)}^2 > C \\sigma^2 \\left(\\frac{\\log n}{n}\\right)^{\\frac{2\\beta}{2\\beta + d}} + \\frac{C' \\tau^{-2}}{n} \\right) \\le n^{-c}",
    ]) expect(renderTex(tex, true)).toStartWith("<svg");
  });
});
