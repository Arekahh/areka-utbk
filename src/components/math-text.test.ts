import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { MathText } from "./math-text";

it("merender rumus dan gambar, teks lain apa adanya", () => {
  const html = renderToStaticMarkup(createElement(MathText, { text: "Nilai $\\frac{5}{6}$ <b> [gambar: https://x.test/a.png]" }));
  expect(html).toContain("katex");
  expect(html).toContain('src="https://x.test/a.png"');
  expect(html).toContain("&lt;b&gt;");
});
