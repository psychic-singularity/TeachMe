import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { ChatMath } from "./chat-math";

function reply(text: string) {
  return renderToStaticMarkup(createElement(ChatMath, { text }));
}

test("renders mixed tutor math, including bold, inequalities and multiline steps", () => {
  const html = reply(String.raw`**For \(x<0\)** use $x^2$.
  \[
    \boxed{\frac{1}{2}}
  \]
  $$\int_0^1 x\,dx$$`);
  expect(html.match(/<math /g)).toHaveLength(4);
  expect(html.match(/class="katex-display"/g)).toHaveLength(2);
  expect(html).toContain("<strong>For ");
});

test("keeps currency, code and incomplete expressions literal", () => {
  const text = "From $12.50 to $10.50. `$x$` and \\(unfinished";
  expect(reply(text)).toBe(text);
});

test("malformed and untrusted math stay escaped without breaking later math", () => {
  const html = reply(String.raw`\(\frac{\) \(\href{url}{bad}\) <img src=x> \(a+b\)`);
  expect(html).toContain("\\href");
  expect(html).toContain("&lt;img");
  expect(html).not.toContain("<a ");
  expect(html.match(/<math /g)).toHaveLength(1);
});

test("renders discrete math and number-theory commands from prime-check replies", () => {
  const html = reply(String.raw`Test \( n \bmod 2 = 0 \) up to \( \sqrt{n} \).
  \[
    n \text{ is prime} \iff n > 1 \text{ and } \forall\, d \in \{2, 3, \dots, \lfloor\sqrt{n}\rfloor\},\; n \bmod d \neq 0
  \]`);
  expect(html.match(/<math /g)).toHaveLength(3);
  expect(html).toContain('class="katex-display"');
  expect(html).toContain("∀");
  expect(html).toContain("⌊");
  expect(html).toContain("⌋");
  expect(html).toContain("⟺");
  expect(html).not.toContain("\\(");
  expect(html).not.toContain("\\[");
});
