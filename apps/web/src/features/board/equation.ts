import katex from "katex";

// A small teaching subset; expansion/HTML/resource commands are intentionally absent.
const macros = new Set([
  "frac",
  "sqrt",
  "sin",
  "cos",
  "tan",
  "log",
  "ln",
  "exp",
  "pi",
  "theta",
  "alpha",
  "beta",
  "gamma",
  "Delta",
  "delta",
  "sum",
  "int",
  "infty",
  "cdot",
  "times",
  "div",
  "pm",
  "le",
  "ge",
  "neq",
  "approx",
  "left",
  "right",
  "text",
  "mathrm",
  "mathbf",
  "underbrace",
  "overbrace",
  "vec",
  "hat",
  "bar",
  "quad",
  "qquad",
  "langle",
  "rangle",
]);

// Chat has no board protocol counterpart. Keep the board command set unchanged.
const chatMacros = new Set(
  ("lim to rightarrow Rightarrow implies iff partial nabla dfrac tfrac binom " +
    "prod leq geq ne lt gt in notin cup cap subset subseteq emptyset mathbb " +
    "cdots ldots dots circ degree angle perp parallel equiv propto sim " +
    "bmod pmod mod forall exists lfloor rfloor lceil rceil land lor neg " +
    "mid nmid setminus bigcup bigcap mapsto longmapsto longrightarrow " +
    "Longleftrightarrow Longrightarrow " +
    "arcsin arccos arctan sec csc cot max min det boxed overline lvert rvert " +
    "lambda mu sigma omega phi rho tau epsilon Gamma Sigma Omega % $ :").split(" "),
);

export function validateLatex(source: string, chat = false): boolean {
  if (
    !source.length ||
    source.length > 1000 ||
    /[<>\u0000-\u001f]/.test(source)
  )
    return false;
  const commands = source.match(/\\(?:[A-Za-z]+|.)/g) ?? [];
  if (
    !commands.every(
      (command) =>
        macros.has(command.slice(1)) ||
        (chat && chatMacros.has(command.slice(1))) ||
        /^\\[{} ,;!|]$/.test(command),
    )
  )
    return false;
  let depth = 0;
  for (const char of source.replace(/\\[{}]/g, "")) {
    if (char === "{") depth++;
    if (char === "}") depth--;
    if (depth < 0 || depth > 20) return false;
  }
  return depth === 0;
}

export function renderEquation(
  source: string,
  chat?: { displayMode: boolean },
): { html: string; error: false } | { error: true; html: "" } {
  if (!validateLatex(source, !!chat)) return { html: "", error: true };
  try {
    return {
      html: katex.renderToString(source, {
        displayMode: chat?.displayMode ?? false,
        trust: false,
        strict: "error",
        throwOnError: true,
        maxExpand: 100,
        maxSize: 10,
        output: "htmlAndMathml",
      }),
      error: false,
    };
  } catch {
    // Never insert KaTeX error messages (they can contain input) as HTML.
    return { html: "", error: true };
  }
}
