import { describe, expect, it } from "vitest";
import { fill, MISSING, parse, placeholders, safeHref, safeImage, textOf, wordCount } from "./markdown";

describe("help article format", () => {
  it("parses every supported block", () => {
    const md = [
      "## Before you start",
      "Plain **bold** and *italic* with `code` and a [link](/help/articles/x).",
      "- one",
      "- two",
      "1. first",
      "2. second",
      "| A | B |",
      "|---|---|",
      "| 1 | 2 |",
      '![A screen](/help/media/abcdef12-3456 "The search screen")',
      "> [!WARNING] Careful",
      "> still careful",
      ":::steps",
      "1. Open People: it's in the sidebar.",
      "2. Filter",
      ":::",
      "```",
      "npm test",
      "```",
      "### Before you start",
    ].join("\n");
    const b = parse(md);
    expect(b.map((x) => x.t)).toEqual(["h2", "p", "ul", "ol", "table", "img", "callout", "steps", "code", "h3"]);
    expect(b[0]).toMatchObject({ id: "before-you-start" });
    expect(b[9]).toMatchObject({ id: "before-you-start-2" });
    expect(b[5]).toMatchObject({ caption: "The search screen" });
    expect(b[6]).toMatchObject({ kind: "warning" });
    expect(b[7]).toMatchObject({ items: [{ title: [{ t: "text", v: "Open People" }], detail: [{ t: "text", v: "it's in the sidebar." }] }, { title: [{ t: "text", v: "Filter" }] }] });
    expect(textOf(b)).toContain("still careful");
  });

  it("never lets unsafe links or images through", () => {
    for (const bad of ["javascript:alert(1)", "//evil.example", "http://plain.example", "data:text/html,x", "/x\"onmouseover"]) expect(safeHref(bad)).toBeNull();
    expect(safeHref("https://uaegtm.com/pricing")).toBe("https://uaegtm.com/pricing");
    expect(safeHref("mailto:hello@uaegtm.com")).toBe("mailto:hello@uaegtm.com");
    expect(safeImage("https://evil.example/a.png")).toBeNull();
    expect(safeImage("/help-images/search.svg")).toBeNull();
    const b = parse("[click](javascript:alert(1)) <script>x</script>\n![x](https://evil.example/a.png)");
    expect(b).toHaveLength(1);
    expect(JSON.stringify(b)).not.toContain('"t":"a"');
    expect(textOf(b)).toContain("<script>x</script>"); // shown as text, never markup
  });

  it("fills live values, with words for missing ones, and never invents a figure", () => {
    const v = { "price:pack_starter": "AED 99" };
    expect(fill("Starter is {{price:pack_starter}}.", v)).toBe("Starter is AED 99.");
    expect(fill("Email costs {{reveal:email|the price shown in the app}}.", v)).toBe("Email costs the price shown in the app.");
    expect(fill("Trial: {{trial:credits}}", v)).toBe(`Trial: ${MISSING}`);
    expect(placeholders("{{a:b}} {{c|d}}")).toEqual([{ key: "a:b", fallback: false }, { key: "c", fallback: true }]);
  });

  it("counts words", () => {
    expect(wordCount("UAEGTM's search, in 7 emirates.")).toBe(5);
  });
});
