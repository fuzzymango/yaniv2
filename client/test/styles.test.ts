/**
 * The stylesheet guard (spec #302): the rules about where a value may live in `styles.css`,
 * checked mechanically so a later change can't quietly break one.
 *
 * Components are not tested here, and the stylesheet has no test of its own otherwise, so
 * this reads the CSS as text. It parses it itself rather than taking a dependency: one
 * stylesheet, written by us, with no nesting, needs only comments stripped and braces
 * walked. Every failure names the selectors at fault, so a message alone says what to fix.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

interface Declaration {
  property: string;
  value: string;
}

interface Rule {
  /** The at-rules this rule sits inside, outermost first: `@media (…)`, `@keyframes x`. */
  at: string[];
  /** The selector, or a keyframe step such as `50%`. */
  selector: string;
  declarations: Declaration[];
}

/** Where a rule is, the way a failure names it: `@keyframes slap-pulse 50%`, `.chip`. */
function where(rule: Rule): string {
  return [...rule.at, rule.selector].join(" ");
}

function declarationsOf(body: string): Declaration[] {
  return body
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part.includes(":"))
    .map((part) => {
      const colon = part.indexOf(":");
      return { property: part.slice(0, colon).trim(), value: part.slice(colon + 1).trim() };
    });
}

function parse(css: string): Rule[] {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const rules: Rule[] = [];
  const at: string[] = [];
  let open: Rule | null = null;
  let buffer = "";

  for (const char of text) {
    if (char === "{") {
      const prelude = buffer.trim().replace(/\s+/g, " ");
      buffer = "";
      if (prelude.startsWith("@")) at.push(prelude);
      else open = { at: [...at], selector: prelude, declarations: [] };
    } else if (char === "}") {
      if (open !== null) {
        open.declarations = declarationsOf(buffer);
        rules.push(open);
        open = null;
      } else {
        at.pop();
      }
      buffer = "";
    } else if (char === ";" && open === null) {
      // A statement at-rule such as `@import`, which has no block to open.
      buffer = "";
    } else {
      buffer += char;
    }
  }
  return rules;
}

const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const rules = parse(css);
const root = rules.find((rule) => rule.at.length === 0 && rule.selector === ":root");

/**
 * Every token spec #302 names, which later modules read by name. The literals at the end
 * are the cards', banners' and comet's colours, given names so no hex lives outside `:root`.
 */
const TOKENS = [
  // Colour: one job each.
  "--turn",
  "--main",
  "--main-ink",
  "--chosen",
  "--ink",
  "--ink-dim",
  "--muted",
  "--focus",
  "--danger",
  "--news",
  "--away",
  "--milestone",
  "--info",
  "--card",
  "--felt",
  "--felt-dark",
  "--announce-yaniv",
  "--announce-assaf",
  "--suit-red",
  "--suit-black",
  "--joker",
  "--card-back",
  "--card-back-stripe",
  "--announce-shade",
  "--comet",
  "--comet-glow",
  // Surfaces.
  "--slate",
  "--raised",
  "--edge",
  "--slate-shadow",
  "--raised-shadow",
  "--well",
  "--well-shadow",
  "--scrim",
  // Type.
  "--font-display",
  "--font-body",
  "--text-display",
  "--text-code",
  "--text-title",
  "--text-body",
  "--text-small",
  "--text-label",
  // Shape and size.
  "--radius-card",
  "--radius-control",
  "--radius-dialog",
  "--radius-round",
  "--control-h",
  "--segment-h",
  "--tap",
  "--plate-w",
  "--plate-h",
];

/**
 * The elements that exist in exactly one type role today, and what that role sets. Every other
 * `font-size` migrates with the module that owns its screen, which adds its rows here.
 */
const TYPE_ROLES: Record<string, Record<string, string>> = {
  body: { "font-family": "var(--font-body)", "font-size": "var(--text-body)" },
  ".menu__title": {
    "font-family": "var(--font-display)",
    "font-size": "var(--text-display)",
    "font-weight": "800",
  },
  ".code__value": {
    "font-family": "var(--font-display)",
    "font-size": "var(--text-code)",
    "font-weight": "800",
    "letter-spacing": "0.16em",
    "text-indent": "0.16em",
    "font-variant-numeric": "tabular-nums",
  },
  ".modal__title": {
    "font-family": "var(--font-display)",
    "font-size": "var(--text-title)",
    "font-weight": "700",
  },
  ".dropped__title": {
    "font-family": "var(--font-display)",
    "font-size": "var(--text-title)",
    "font-weight": "700",
  },
  ".field__label": {
    "font-size": "var(--text-label)",
    "font-weight": "600",
    "text-transform": "uppercase",
    "letter-spacing": "0.08em",
  },
  ".dropped__detail": { "font-size": "var(--text-body)" },
  ".resuming__detail": { "font-size": "var(--text-body)" },
};

describe("the stylesheet parser", () => {
  it("names a keyframe step and a media rule by the at-rule they sit in", () => {
    const parsed = parse(`
      /* a comment { with braces } */
      @import url("x.css");
      .a { color: red; }
      @media (min-width: 40rem) { .b { margin: 0; } }
      @keyframes slap-pulse { 50% { opacity: 0.5; } }
    `);

    assert.deepEqual(parsed.map(where), [
      ".a",
      "@media (min-width: 40rem) .b",
      "@keyframes slap-pulse 50%",
    ]);
    assert.deepEqual(parsed[2]?.declarations, [{ property: "opacity", value: "0.5" }]);
  });
});

describe("styles.css", () => {
  it("defines every role token on the first :root block", () => {
    assert.ok(root, "styles.css has no top-level :root block");
    const defined = new Set(root.declarations.map((declaration) => declaration.property));
    const missing = TOKENS.filter((token) => !defined.has(token));

    assert.deepEqual(missing, [], `:root is missing ${missing.join(", ")}`);
  });

  it("names every yellow by its role, never --accent", () => {
    const accent = rules
      .filter((rule) =>
        rule.declarations.some(
          (declaration) =>
            declaration.property.includes("--accent") || declaration.value.includes("--accent"),
        ),
      )
      .map(where);

    assert.deepEqual(accent, [], `--accent is still used by ${accent.join(", ")}`);
  });

  it("keeps every hex colour literal inside :root", () => {
    const literal = rules
      .filter((rule) => rule !== root)
      .filter((rule) =>
        rule.declarations.some((declaration) => /#[0-9a-f]{3,8}\b/i.test(declaration.value)),
      )
      .map(where);

    assert.deepEqual(literal, [], `hex colours outside :root: ${literal.join(", ")}`);
  });

  it("draws every keyboard focus ring in --focus", () => {
    const yellow = rules
      .filter((rule) => rule.selector.includes(":focus-visible"))
      .filter((rule) =>
        rule.declarations.some(
          (declaration) =>
            declaration.property === "outline" && !declaration.value.includes("var(--focus)"),
        ),
      )
      .map(where);

    assert.deepEqual(yellow, [], `focus rings not in --focus: ${yellow.join(", ")}`);
  });

  it("rounds every corner with one of the four radius tokens", () => {
    const corner = /^(0|var\(--radius-(card|control|dialog|round)\))$/;
    const literal = rules
      .filter((rule) =>
        rule.declarations.some(
          (declaration) =>
            !declaration.property.startsWith("--") &&
            declaration.property.endsWith("radius") &&
            declaration.value !== "inherit" &&
            !declaration.value.split(/\s+/).every((part) => corner.test(part)),
        ),
      )
      .map(where);

    assert.deepEqual(literal, [], `radii not a radius token: ${literal.join(", ")}`);
  });

  it("sets each element that has exactly one type role in that role", () => {
    const wrong = Object.entries(TYPE_ROLES).flatMap(([selector, role]) => {
      const rule = rules.find((candidate) => candidate.at.length === 0 && candidate.selector === selector);
      if (!rule) return [`${selector} (no rule)`];
      const set = new Map(rule.declarations.map((declaration) => [declaration.property, declaration.value]));
      return Object.entries(role)
        .filter(([property, value]) => set.get(property) !== value)
        .map(([property, value]) => `${selector} ${property} is ${set.get(property)}, not ${value}`);
    });

    assert.deepEqual(wrong, [], `type roles not applied: ${wrong.join("; ")}`);
  });

  it("lets no other rule resize an element that has a type role", () => {
    const resized = rules
      .filter((rule) => !(rule.at.length === 0 && rule.selector in TYPE_ROLES))
      .filter((rule) =>
        rule.selector
          .split(",")
          .some((part) => Object.keys(TYPE_ROLES).some((role) => part.trim().endsWith(role))),
      )
      .filter((rule) =>
        rule.declarations.some((declaration) =>
          ["font", "font-family", "font-size", "font-weight"].includes(declaration.property),
        ),
      )
      .map(where);

    assert.deepEqual(resized, [], `type roles overridden by ${resized.join(", ")}`);
  });

  it("gives a control with no ring of its own the ink ring, not the browser's", () => {
    const baseline = rules.find((rule) => rule.at.length === 0 && rule.selector === ":focus-visible");

    assert.ok(baseline, "styles.css has no top-level :focus-visible rule");
    assert.deepEqual(baseline.declarations, [
      { property: "outline", value: "2px solid var(--focus)" },
      { property: "outline-offset", value: "2px" },
    ]);
  });
});
