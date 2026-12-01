import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { RING_CORNER } from "../src/milestone.ts";

interface Declaration {
  property: string;
  value: string;
}

interface Rule {
  at: string[];
  selector: string;
  declarations: Declaration[];
}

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
      buffer = "";
    } else {
      buffer += char;
    }
  }
  return rules;
}

/** The first rule for `selector` outside any at-rule, as opposed to one inside `@media`. */
function topLevel(sheet: Rule[], selector: string): Rule | undefined {
  return sheet.find((rule) => rule.at.length === 0 && rule.selector === selector);
}

/** Where every rule in `among` is that has a declaration `breaks` holds for: what a failure names. */
function offenders(among: Rule[], breaks: (declaration: Declaration) => boolean): string[] {
  return among.filter((rule) => rule.declarations.some(breaks)).map(where);
}

/** Where every rule is whose selector `pattern` matches. */
function selectedBy(sheet: Rule[], pattern: RegExp): string[] {
  return sheet.filter((rule) => pattern.test(rule.selector)).map(where);
}

/** The path of every component whose source `pattern` matches, sorted. */
function filesNaming(sources: ReadonlyMap<string, string>, pattern: RegExp): string[] {
  return [...sources]
    .filter(([, text]) => pattern.test(text))
    .map(([path]) => path)
    .sort();
}

/**
 * Whether `selector` styles a `role` element itself: some part of the list ends in a compound
 * holding `role` as one of its simple selectors. `.menu__title:hover` does; `.lobby__body` is
 * not `body`, and `.menu__title span` styles the span.
 */
function reaches(selector: string, role: string): boolean {
  return selector.split(",").some((part) => {
    const compound = part.trim().split(/\s*[\s>+~]\s*/).at(-1) ?? "";
    const simple: string[] = compound.match(/[.#]?[\w-]+|\[[^\]]*\]|::?[\w-]+(?:\([^)]*\))?|\*/g) ?? [];
    return simple.includes(role);
  });
}

const TOKENS = [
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
  "--slate",
  "--raised",
  "--edge",
  "--slate-shadow",
  "--raised-shadow",
  "--well",
  "--well-shadow",
  "--scrim",
  "--font-display",
  "--font-body",
  "--text-display",
  "--text-code",
  "--text-title",
  "--text-body",
  "--text-small",
  "--text-label",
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

const CODE_FACE = {
  "font-family": "var(--font-display)",
  "font-size": "var(--text-code)",
  "font-weight": "800",
  "letter-spacing": "0.16em",
  "text-indent": "0.16em",
  "font-variant-numeric": "tabular-nums",
};

const LABEL_FACE = {
  "font-size": "var(--text-label)",
  "font-weight": "600",
  "text-transform": "uppercase",
  "letter-spacing": "0.08em",
};

const TYPE_ROLES: Record<string, Record<string, string>> = {
  body: { "font-family": "var(--font-body)", "font-size": "var(--text-body)" },
  ".menu__title": {
    "font-family": "var(--font-display)",
    "font-size": "var(--text-display)",
    "font-weight": "800",
  },
  ".code__label": LABEL_FACE,
  ".code__value": CODE_FACE,
  ".room-code__slot": CODE_FACE,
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
  ".field__label": LABEL_FACE,
  ".seats__title": LABEL_FACE,
  ".seat__name": { "font-size": "var(--text-body)", "font-weight": "700" },
  ".settings__title": LABEL_FACE,
  ".setting__label": { "font-size": "var(--text-small)" },
  ".settings__hint": { "font-size": "var(--text-small)" },
  ".menu__or": { "font-size": "var(--text-small)" },
  ".dropped__detail": { "font-size": "var(--text-body)" },
  ".resuming__detail": { "font-size": "var(--text-body)" },
};

const CONTROL_H = { "min-height": "var(--control-h)" };
const SIZES: Record<string, Record<string, string>> = {
  ":root": { "--tap": "2.75rem", "--control-h": "3rem" },
  ".button": CONTROL_H,
  ".field__input": {
    ...CONTROL_H,
    border: "0",
    "border-radius": "var(--radius-control)",
    background: "var(--well)",
    "box-shadow": "var(--well-shadow)",
    "font-size": "var(--text-body)",
  },
  ".field__input::placeholder": { color: "var(--muted)" },
  ".hint": CONTROL_H,
  ".menu__identity": CONTROL_H,
  ".profile__header": CONTROL_H,
  ".profile__row": CONTROL_H,
  ".history__toggle": CONTROL_H,
  ".segmented": {
    height: "var(--segment-h)",
    padding: "3px",
    "border-radius": "var(--radius-control)",
    background: "var(--well)",
  },
  '.segmented__option[aria-pressed="true"]': { background: "var(--chosen)", color: "var(--main-ink)" },
  ".room-code__slot": {
    width: "3.25rem",
    height: "3.25rem",
    "border-radius": "var(--radius-control)",
    background: "var(--well)",
    "box-shadow": "var(--well-shadow)",
  },
  /* 16px so iOS Safari does not zoom the page on focus. */
  ".room-code__input": {
    color: "transparent",
    "caret-color": "transparent",
    background: "transparent",
    "font-size": "var(--text-body)",
  },
};

const DISABLED = { opacity: "0.45" };
const BUTTONS: Record<string, Record<string, string>> = {
  ".button": { background: "var(--slate)", color: "var(--ink)" },
  ".button:disabled": DISABLED,
  ".button--main": { background: "var(--main)", color: "var(--main-ink)" },
  ".button--quiet": { background: "none", color: "var(--ink-dim)" },
  ".button--destructive": {
    "border-color": "color-mix(in srgb, var(--danger) 45%, transparent)",
    color: "var(--danger)",
  },
  ".icon-button": {
    width: "var(--tap)",
    height: "var(--tap)",
    "border-radius": "var(--radius-round)",
    background: "var(--slate)",
  },
  ".icon-button--small": { width: "2.25rem", height: "2.25rem" },
  ".icon-button:disabled": DISABLED,
  ".segmented__option:disabled": DISABLED,
};

const SHEET = "max(8px, env(safe-area-inset-top)) 8px calc(8px + env(safe-area-inset-bottom))";
const DIALOG: Record<string, Record<string, string>> = {
  ".modal": { "align-items": "flex-end", padding: SHEET, background: "var(--scrim)" },
  ".modal__panel": {
    "max-width": "30rem",
    "max-height": "100%",
    "overflow-y": "auto",
    "border-radius": "var(--radius-dialog)",
    background: "var(--raised)",
    "box-shadow": "inset 0 0 0 1px var(--edge), var(--raised-shadow)",
  },
  ".modal__hint": { color: "var(--ink-dim)" },
  ".modal__choice": { display: "flex" },
};

const PANEL: Record<string, Record<string, string>> = {
  ".settings": {
    "border-radius": "var(--radius-control)",
    background: "var(--slate)",
    "box-shadow": "inset 0 0 0 1px var(--edge), var(--slate-shadow)",
  },
  ".field__input--score": { "text-align": "right" },
  ".setting__unit": { color: "var(--muted)" },
  ".settings__hint": { color: "var(--ink-dim)" },
};

const LOCKED: Record<string, Record<string, string>> = {
  ".segmented--locked .segmented__option:disabled": { opacity: "1" },
  ".settings--locked .field__input:disabled": { opacity: "1", "-webkit-text-fill-color": "currentColor" },
};

const TOAST: Record<string, Record<string, string>> = {
  ".toast": {
    "min-height": "var(--control-h)",
    "border-radius": "var(--radius-control)",
    background: "var(--raised)",
    "box-shadow": "inset 0 0 0 1px var(--edge), var(--raised-shadow)",
    color: "var(--ink)",
  },
  ".toast__tone": { "border-radius": "var(--radius-round)", color: "var(--danger)" },
  ".toast--neutral .toast__tone": { color: "var(--info)" },
};

/** A block whose every font-size is a role: the room settings, and the main menu. */
const SETTINGS_BLOCK = /\.settings?(__|--|(?![\w-]))/;
const MENU_BLOCK = /\.menu(__|--|(?![\w-]))/;

function fontSizeLiterals(sheet: Rule[], block: RegExp): string[] {
  return offenders(
    sheet.filter((rule) => block.test(rule.selector)),
    (declaration) => declaration.property === "font-size" && !/^var\(--text-[\w-]+\)$/.test(declaration.value),
  );
}

function toastDismissRules(sheet: Rule[]): string[] {
  return selectedBy(sheet, /\.toast__dismiss(?![\w-])/);
}

const REMOVED_TOKEN = /--(surface|tap-compact)(?![\w-])/;

/*
 * Each rule is a function of a parsed sheet returning what it found wrong, so the suite runs the
 * same code over styles.css and over a small sheet that breaks it on purpose.
 */

function missingTokens(sheet: Rule[]): string[] {
  const defined = new Set(topLevel(sheet, ":root")?.declarations.map((declaration) => declaration.property));
  return TOKENS.filter((token) => !defined.has(token));
}

function accentUses(sheet: Rule[]): string[] {
  return offenders(
    sheet,
    (declaration) => declaration.property.includes("--accent") || declaration.value.includes("--accent"),
  );
}

function hexOutsideRoot(sheet: Rule[]): string[] {
  const root = topLevel(sheet, ":root");
  return offenders(
    sheet.filter((rule) => rule !== root),
    (declaration) => /#[0-9a-f]{3,8}\b/i.test(declaration.value),
  );
}

function focusRingFaults(sheet: Rule[]): string[] {
  const root = topLevel(sheet, ":root");
  const token = root?.declarations.find((declaration) => declaration.property === "--focus")?.value;
  const faults = token === "var(--ink)" ? [] : [`:root --focus is ${token}, not var(--ink)`];

  for (const rule of sheet) {
    const ring = rule.selector.includes(":focus-visible");
    for (const { property, value } of rule.declarations) {
      if (property === "--focus" && rule !== root) faults.push(`${where(rule)} redefines --focus`);
      if (!property.startsWith("outline")) continue;
      if (!ring) {
        faults.push(`${where(rule)} sets ${property} outside a focus ring`);
      } else if (property === "outline") {
        if (value !== "2px solid var(--focus)") faults.push(`${where(rule)} outline is ${value}`);
      } else if (property === "outline-offset") {
        if (value !== "2px") faults.push(`${where(rule)} outline-offset is ${value}, not 2px`);
      } else {
        faults.push(`${where(rule)} sets ${property}`);
      }
    }
  }
  return faults;
}

const NESTED_CORNER = /^calc\(var\(--radius-(card|control|dialog|round)\) - \d+px\)$/;

function radiusLiterals(sheet: Rule[]): string[] {
  const corner = /^(0|var\(--radius-(card|control|dialog|round)\))$/;
  return offenders(
    sheet,
    (declaration) =>
      !declaration.property.startsWith("--") &&
      declaration.property.endsWith("radius") &&
      declaration.value !== "inherit" &&
      !NESTED_CORNER.test(declaration.value) &&
      !declaration.value.split(/\s+/).every((part) => corner.test(part)),
  );
}

function unapplied(sheet: Rule[], wanted: Record<string, Record<string, string>>): string[] {
  return Object.entries(wanted).flatMap(([selector, role]) => {
    const rule = topLevel(sheet, selector);
    if (!rule) return [`${selector} (no rule)`];
    const set = new Map(rule.declarations.map((declaration) => [declaration.property, declaration.value]));
    return Object.entries(role)
      .filter(([property, value]) => set.get(property) !== value)
      .map(([property, value]) => `${selector} ${property} is ${set.get(property)}, not ${value}`);
  });
}

/** Rules other than a role's own that change what the role sets, or any font property. */
function typeRoleOverrides(sheet: Rule[]): string[] {
  const found = Object.entries(TYPE_ROLES).flatMap(([selector, role]) => {
    const own = topLevel(sheet, selector);
    const guarded = new Set(["font", "font-family", "font-size", "font-weight", ...Object.keys(role)]);
    return offenders(
      sheet.filter((rule) => rule !== own && reaches(rule.selector, selector)),
      (declaration) => guarded.has(declaration.property),
    );
  });
  return [...new Set(found)];
}

function removedTokenUses(sheet: Rule[], sources: ReadonlyMap<string, string>): string[] {
  const rules = offenders(
    sheet,
    (declaration) => REMOVED_TOKEN.test(declaration.property) || REMOVED_TOKEN.test(declaration.value),
  );
  return [...rules, ...filesNaming(sources, REMOVED_TOKEN)];
}

function ringCornerDrift(sheet: Rule[]): string[] {
  const radius = topLevel(sheet, ":root")?.declarations.find(
    (declaration) => declaration.property === "--radius-control",
  )?.value;
  return radius === `${RING_CORNER}px` ? [] : [`--radius-control is ${radius}, RING_CORNER is ${RING_CORNER}px`];
}

const SVG_ALLOWED = new Set(["shared/Icon.tsx", "table/MilestoneRing.tsx"]);

function svgOutsideIcon(sources: ReadonlyMap<string, string>): string[] {
  return filesNaming(sources, /<svg/).filter((path) => !SVG_ALLOWED.has(path));
}

function primaryButtonUses(sheet: Rule[], sources: ReadonlyMap<string, string>): string[] {
  return [...selectedBy(sheet, /\.button--primary/), ...filesNaming(sources, /button--primary/)];
}

function chipRules(sheet: Rule[]): string[] {
  return selectedBy(sheet, /\.chip(s|--[\w-]+)?(?![\w-])/);
}

function clientComponents(): Map<string, string> {
  const root = new URL("../src/", import.meta.url);
  const paths = readdirSync(root, { recursive: true, encoding: "utf8" }).filter((path) => path.endsWith(".tsx"));
  return new Map(paths.map((path) => [path.replaceAll("\\", "/"), readFileSync(new URL(path, root), "utf8")]));
}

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

describe("a role selector", () => {
  it("reaches the element itself, in any state, but not a lookalike or a descendant", () => {
    assert.equal(reaches(".menu__title", ".menu__title"), true);
    assert.equal(reaches(".menu__title:hover", ".menu__title"), true);
    assert.equal(reaches(".a, .lobby .menu__title.is-big", ".menu__title"), true);
    assert.equal(reaches(".menu__title span", ".menu__title"), false);
    assert.equal(reaches(".lobby__body", "body"), false);
    assert.equal(reaches(".dropped__body", "body"), false);
    assert.equal(reaches("body", "body"), true);
  });
});

describe("styles.css", () => {
  const sheet = parse(readFileSync(new URL("../src/styles.css", import.meta.url), "utf8"));

  it("defines every role token on the first :root block", () => {
    const missing = missingTokens(sheet);
    assert.deepEqual(missing, [], `:root is missing ${missing.join(", ")}`);
  });

  it("names every yellow by its role, never --accent", () => {
    const accent = accentUses(sheet);
    assert.deepEqual(accent, [], `--accent is still used by ${accent.join(", ")}`);
  });

  it("keeps every hex colour literal inside :root", () => {
    const literal = hexOutsideRoot(sheet);
    assert.deepEqual(literal, [], `hex colours outside :root: ${literal.join(", ")}`);
  });

  it("draws every keyboard focus ring 2px in --focus, and lets nothing else touch an outline", () => {
    const faults = focusRingFaults(sheet);
    assert.deepEqual(faults, [], `focus rings: ${faults.join("; ")}`);
  });

  it("rounds every corner with one of the four radius tokens", () => {
    const literal = radiusLiterals(sheet);
    assert.deepEqual(literal, [], `radii not a radius token: ${literal.join(", ")}`);
  });

  it("sets each element that has exactly one type role in that role", () => {
    const wrong = unapplied(sheet, TYPE_ROLES);
    assert.deepEqual(wrong, [], `type roles not applied: ${wrong.join("; ")}`);
  });

  it("stands every control at --control-h, makes a text field, a segmented track and a room-code slot Wells, and --tap 44px", () => {
    const wrong = unapplied(sheet, SIZES);
    assert.deepEqual(wrong, [], `sizes not applied: ${wrong.join("; ")}`);
  });

  it("draws each button variant, the icon button's round Slate circle at both sizes, and disabled at 45%", () => {
    const wrong = unapplied(sheet, BUTTONS);
    assert.deepEqual(wrong, [], `buttons not drawn as the kit's: ${wrong.join("; ")}`);
  });

  it("draws every dialog as a bottom sheet on Raised over the scrim, capped to the column", () => {
    const wrong = unapplied(sheet, DIALOG);
    assert.deepEqual(wrong, [], `dialog not a bottom sheet: ${wrong.join("; ")}`);
  });

  it("draws the room settings as a Slate panel, the score right-aligned with a muted unit", () => {
    const wrong = unapplied(sheet, PANEL);
    assert.deepEqual(wrong, [], `settings panel not drawn as #292's: ${wrong.join("; ")}`);
  });

  it("draws a locked segmented option and score field at full strength, where a disabled control fades", () => {
    const wrong = unapplied(sheet, LOCKED);
    assert.deepEqual(wrong, [], `locked options faded: ${wrong.join("; ")}`);
  });

  it("sizes no settings text with a literal: every .settings* and .setting* font-size is a role", () => {
    const literal = fontSizeLiterals(sheet, SETTINGS_BLOCK);
    assert.deepEqual(literal, [], `settings font-size literals: ${literal.join(", ")}`);
  });

  it("sizes no menu text with a literal: every .menu* font-size is a role", () => {
    const literal = fontSizeLiterals(sheet, MENU_BLOCK);
    assert.deepEqual(literal, [], `menu font-size literals: ${literal.join(", ")}`);
  });

  it("draws every toast on Raised in ink, its tone carried by a round icon", () => {
    const wrong = unapplied(sheet, TOAST);
    assert.deepEqual(wrong, [], `toast not restyled: ${wrong.join("; ")}`);
  });

  it("styles no .toast__dismiss: the toast's ✕ is an IconButton", () => {
    const left = toastDismissRules(sheet);
    assert.deepEqual(left, [], `.toast__dismiss rules remain: ${left.join(", ")}`);
  });

  it("lets no other rule restyle an element that has a type role", () => {
    const resized = typeRoleOverrides(sheet);
    assert.deepEqual(resized, [], `type roles overridden by ${resized.join(", ")}`);
  });

  it("rounds the milestone ring with the nameplate's own corner", () => {
    assert.deepEqual(ringCornerDrift(sheet), []);
  });

  it("styles no option chip: the segmented control took the place of .chip, .chips and .chip--*", () => {
    const left = chipRules(sheet);
    assert.deepEqual(left, [], `chip rules remain: ${left.join(", ")}`);
  });

  it("gives a control with no ring of its own the ink ring, not the browser's", () => {
    const baseline = topLevel(sheet, ":focus-visible");

    assert.ok(baseline, "styles.css has no top-level :focus-visible rule");
    assert.deepEqual(baseline.declarations, [
      { property: "outline", value: "2px solid var(--focus)" },
      { property: "outline-offset", value: "2px" },
    ]);
  });
});

describe("client components", () => {
  const sheet = parse(readFileSync(new URL("../src/styles.css", import.meta.url), "utf8"));
  const components = clientComponents();

  it("draw every icon through Icon: no other .tsx holds an <svg but the milestone ring", () => {
    const drawn = svgOutsideIcon(components);
    assert.deepEqual(drawn, [], `inline <svg outside Icon: ${drawn.join(", ")}`);
  });

  it("ask for the main button as .button--main: .button--primary is named nowhere", () => {
    const left = primaryButtonUses(sheet, components);
    assert.deepEqual(left, [], `.button--primary is still named by ${left.join(", ")}`);
  });

  it("neither define nor read --surface or --tap-compact, in the sheet or a component", () => {
    const left = removedTokenUses(sheet, components);
    assert.deepEqual(left, [], `removed tokens still named by ${left.join(", ")}`);
  });
});

describe("each rule, given a sheet that breaks it", () => {
  it("names a settings rule sized with a literal, and passes one sized by a role", () => {
    const literal = fontSizeLiterals(
      parse(".setting__label { font-size: 0.85rem; } .settings__title { font-size: var(--text-label); } .seat { font-size: 1rem; }"),
      SETTINGS_BLOCK,
    );
    assert.deepEqual(literal, [".setting__label"]);
  });

  it("names a menu rule sized with a literal, but not a .menubar lookalike", () => {
    const literal = fontSizeLiterals(
      parse(".menu__or { font-size: 0.9rem; } .menu__title { font-size: var(--text-display); } .menubar { font-size: 1rem; }"),
      MENU_BLOCK,
    );
    assert.deepEqual(literal, [".menu__or"]);
  });

  it("names the token :root is missing", () => {
    const missing = missingTokens(parse(`:root { ${TOKENS.slice(1).map((token) => `${token}: 0;`).join(" ")} }`));
    assert.deepEqual(missing, ["--turn"]);
  });

  it("names a rule that still reads --accent", () => {
    assert.deepEqual(accentUses(parse(`.a { color: var(--ink); } .b { color: var(--accent); }`)), [".b"]);
  });

  it("names a hex literal outside :root, in any case and inside an at-rule", () => {
    const literal = hexOutsideRoot(
      parse(`:root { --ink: #fff; } .a { color: #FDE047; } @media (x) { .b { background: #000 !important; } }`),
    );
    assert.deepEqual(literal, [".a", "@media (x) .b"]);
  });

  it("names a ring that is not ink, a longhand, a wrong offset and an outline outside a ring", () => {
    const faults = focusRingFaults(
      parse(`
        :root { --focus: var(--main); }
        .a:focus-visible { outline: 2px solid var(--main); }
        .b:focus-visible { outline: 2px solid var(--focus); outline-color: var(--main); }
        .c:focus-visible { outline: 3px solid var(--focus); outline-offset: 0; }
        .d { outline: none; }
        .e:focus { outline-style: none; }
        .f { --focus: red; }
      `),
    );
    assert.deepEqual(faults, [
      ":root --focus is var(--main), not var(--ink)",
      ".a:focus-visible outline is 2px solid var(--main)",
      ".b:focus-visible sets outline-color",
      ".c:focus-visible outline is 3px solid var(--focus)",
      ".c:focus-visible outline-offset is 0, not 2px",
      ".d sets outline outside a focus ring",
      ".e:focus sets outline-style outside a focus ring",
      ".f redefines --focus",
    ]);
  });

  it("names a literal radius, a longhand and one bad part of a shorthand", () => {
    const literal = radiusLiterals(
      parse(`
        .a { border-radius: 8px; }
        .b { border-top-left-radius: 50%; }
        .c { border-radius: 0 var(--radius-control) 3px 0; }
        .d { border-radius: var(--radius-card) 0; }
        .e { border-radius: calc(var(--radius-control) - 3px); }
        .f { border-radius: calc(10px - 3px); }
        .g { border-radius: calc(var(--radius-control) + 3px); }
      `),
    );
    assert.deepEqual(literal, [".a", ".b", ".c", ".f", ".g"]);
  });

  it("names a type role set to the wrong value", () => {
    const sheet = parse(`.menu__title { font-family: var(--font-display); font-size: 2rem; font-weight: 800; }`);
    assert.ok(unapplied(sheet, TYPE_ROLES).includes(".menu__title font-size is 2rem, not var(--text-display)"));
  });

  it("names a repeated role rule, a state of it and a role property, but not a lookalike", () => {
    const overrides = typeRoleOverrides(
      parse(`
        .menu__title { font-size: var(--text-display); }
        .menu__title { font-size: 2rem; }
        .menu__title:hover { font-weight: 400; }
        .lobby .code__value { letter-spacing: 0; line-height: 1; }
        .lobby__body { font-size: 1rem; }
      `),
    );
    assert.deepEqual(overrides, [".menu__title", ".menu__title:hover", ".lobby .code__value"]);
  });

  it("names a control below --control-h, a field that is not a Well and a missing rule", () => {
    const wrong = unapplied(
      parse(`.button { min-height: var(--tap); } .field__input { min-height: var(--control-h); }`),
      { ".button": CONTROL_H, ".field__input": { background: "var(--well)" }, ".hint": CONTROL_H },
    );
    assert.deepEqual(wrong, [
      ".button min-height is var(--tap), not var(--control-h)",
      ".field__input background is undefined, not var(--well)",
      ".hint (no rule)",
    ]);
  });

  it("names a rule and a component naming a removed token, but not a longer name or --tap", () => {
    const left = removedTokenUses(
      parse(`
        :root { --surface: 0; }
        .a { min-height: var(--tap-compact); }
        .b { background: var(--surface-2); min-height: var(--tap); }
      `),
      new Map([
        ["lobby/Lobby.tsx", `style={{ background: "var(--surface)" }}`],
        ["shared/IconButton.tsx", `// --tap across`],
      ]),
    );
    assert.deepEqual(left, [":root", ".a", "lobby/Lobby.tsx"]);
  });

  it("names a chip rule in any state or at-rule, but not .seat__chips or a longer name", () => {
    const left = chipRules(
      parse(`
        .chips { display: flex; }
        .chip:disabled { opacity: 0.5; }
        @media (x) { .lobby .chip--on { color: var(--main-ink); } }
        .seat__chips { gap: 0.5rem; }
        .chipper { margin: 0; }
      `),
    );
    assert.deepEqual(left, [".chips", ".chip:disabled", "@media (x) .lobby .chip--on"]);
  });

  it("names a .toast__dismiss rule in any state or at-rule, but not a longer name", () => {
    const left = toastDismissRules(
      parse(`
        .toast__dismiss { width: var(--tap); }
        @media (x) { .toast__dismiss:hover { color: var(--ink); } }
        .toast__dismissed { opacity: 0; }
      `),
    );
    assert.deepEqual(left, [".toast__dismiss", "@media (x) .toast__dismiss:hover"]);
  });

  it("names a nameplate corner that drifts from the ring's", () => {
    assert.deepEqual(ringCornerDrift(parse(`:root { --radius-control: 12px; }`)), [
      `--radius-control is 12px, RING_CORNER is ${RING_CORNER}px`,
    ]);
  });

  it("names a component drawing its own <svg, but not Icon or the milestone ring", () => {
    const drawn = svgOutsideIcon(
      new Map([
        ["shared/Icon.tsx", "<svg viewBox />"],
        ["table/MilestoneRing.tsx", "<svg className />"],
        ["table/LeaveTable.tsx", "<svg className />"],
        ["lobby/Lobby.tsx", "<Icon name />"],
      ]),
    );
    assert.deepEqual(drawn, ["table/LeaveTable.tsx"]);
  });

  it("names a rule and a component still asking for .button--primary, but not .button--main", () => {
    const left = primaryButtonUses(
      parse(`.button--main { color: var(--main-ink); } .lobby .button--primary:disabled { opacity: 0; }`),
      new Map([
        ["lobby/Lobby.tsx", `className="button button--primary"`],
        ["game-end/GameEnd.tsx", `className="button button--main"`],
      ]),
    );
    assert.deepEqual(left, [".lobby .button--primary:disabled", "lobby/Lobby.tsx"]);
  });
});
