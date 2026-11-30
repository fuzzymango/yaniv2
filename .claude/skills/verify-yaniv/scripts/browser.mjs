#!/usr/bin/env node
// A dependency-free browser driver for verify-yaniv: one headless Chrome per player, each
// with its own throwaway profile (so each has its own localStorage — its own seat and
// session token), driven over the DevTools protocol with Node 24's built-in WebSocket.
//
//   browser.mjs open <player> [url]          launch that player's Chrome on url (default http://localhost:$PORT)
//   browser.mjs snapshot <player>            headings, status/alert lines, dialogs, groups, every button and field
//   browser.mjs text <player>                the page's visible text
//   browser.mjs click <player> <name> [--in <group>] [--nth N]   press the button named exactly <name>;
//                                            --in limits it to a role=group (the lobby's "Hand size", "Yaniv at", "Bots")
//   browser.mjs click-prefix <player> <prefix> [--nth N]   same, name starting with <prefix> (e.g. "Draw from the deck")
//   browser.mjs fill <player> <label> <value> [--commit]   type into the field labelled <label>; --commit blurs it
//   browser.mjs wait <player> <text> [--or <text>]... [timeoutMs]   until visible text or a control name
//                                            contains any <text>, ignoring case (CSS upper-cases labels);
//                                            prints which one it saw (default 15000)
//   browser.mjs wait-enabled <player> <name> [timeoutMs]   until the button named <name> exists and is enabled
//   browser.mjs screenshot <player> <path>   PNG of the viewport
//   browser.mjs eval <player> <expression>   evaluate JS in the page and print the JSON result
//   browser.mjs reload <player>
//   browser.mjs close <player>               stop that player's Chrome
//
// The port comes from YANIV_VERIFY_PORT (default 3100), matching launch.sh. Every Chrome's
// pid is recorded in the run dir, and cleanup.sh stops them.

import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const PORT = process.env.YANIV_VERIFY_PORT ?? "3100";
const RUN_DIR = join(process.env.TMPDIR ?? tmpdir(), "yaniv-verify", `run-${PORT}`);
const CHROME =
  process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PHONE = { width: 430, height: 932 };

const [command, player, ...rest] = process.argv.slice(2);
const flag = (name) => {
  const i = rest.indexOf(name);
  if (i === -1) return undefined;
  const [, value] = rest.splice(i, 2);
  return value;
};
const has = (name) => {
  const i = rest.indexOf(name);
  if (i === -1) return false;
  rest.splice(i, 1);
  return true;
};
const die = (message) => {
  console.error(message);
  process.exit(1);
};
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

if (!command || !player) die("usage: browser.mjs <command> <player> ...  (see the header of this file)");
if (!/^[a-z0-9-]+$/i.test(player)) die(`player name must be letters, digits or '-': ${player}`);

const profileDir = join(RUN_DIR, `chrome-${player}`);
const pidFile = join(RUN_DIR, `chrome-${player}.pid`);

async function devtoolsPort() {
  const file = join(profileDir, "DevToolsActivePort");
  for (let i = 0; i < 100; i++) {
    if (existsSync(file)) return readFileSync(file, "utf8").split("\n")[0];
    await sleep(100);
  }
  die(`no Chrome for '${player}' (run: browser.mjs open ${player})`);
}

async function connect() {
  if (!existsSync(pidFile)) die(`no Chrome for '${player}' (run: browser.mjs open ${player})`);
  const port = await devtoolsPort();
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = targets.find((t) => t.type === "page");
  if (!page) die(`'${player}' has no page open`);
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  let id = 0;
  const pending = new Map();
  ws.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      pending.get(message.id)(message);
      pending.delete(message.id);
    }
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const n = ++id;
      pending.set(n, (m) => (m.error ? reject(new Error(m.error.message)) : resolve(m.result)));
      ws.send(JSON.stringify({ id: n, method, params }));
    });
  const evaluate = async (expression) => {
    const result = await send("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true,
      userGesture: true,
    });
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    }
    return result.result.value;
  };
  return { send, evaluate, close: () => ws.close() };
}

// Runs in the page. Accessible names the way this client spells them: aria-label first,
// then aria-labelledby, then the element's own text with whitespace collapsed.
const IN_PAGE = String.raw`
const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden"; };
const squash = (s) => (s ?? "").replace(/\s+/g, " ").trim();
const nameOf = (el) => {
  if (el.getAttribute("aria-label")) return squash(el.getAttribute("aria-label"));
  const by = el.getAttribute("aria-labelledby");
  if (by) return squash(by.split(" ").map((id) => document.getElementById(id)?.textContent).join(" "));
  return squash(el.textContent);
};
const fieldLabel = (el) => {
  if (el.getAttribute("aria-label")) return squash(el.getAttribute("aria-label"));
  if (el.id) { const l = document.querySelector('label[for="' + CSS.escape(el.id) + '"]'); if (l) return squash(l.textContent); }
  const wrap = el.closest("label");
  if (wrap) return squash((wrap.querySelector(".field__label") ?? wrap).textContent);
  return squash(el.getAttribute("placeholder"));
};
const buttons = () => [...document.querySelectorAll("button")].filter(visible);
const fields = () => [...document.querySelectorAll("input, textarea")].filter(visible);
`;

const snapshotJs = `(() => { ${IN_PAGE}
  const lines = [];
  for (const d of document.querySelectorAll('[role="dialog"]')) lines.push('dialog "' + nameOf(d) + '"');
  for (const h of document.querySelectorAll("h1, h2")) if (visible(h)) lines.push(h.tagName.toLowerCase() + ' "' + squash(h.textContent) + '"');
  for (const s of document.querySelectorAll('[role="status"], [role="alert"]')) if (visible(s) && squash(s.textContent)) lines.push(s.getAttribute("role") + ' "' + squash(s.textContent) + '"');
  for (const g of document.querySelectorAll('[role="group"]')) if (visible(g)) lines.push('group "' + nameOf(g) + '"');
  for (const l of document.querySelectorAll("ol[aria-label], ul[aria-label]")) if (visible(l)) {
    lines.push('list "' + nameOf(l) + '"');
    for (const li of l.children) lines.push('  item "' + squash(li.innerText) + '"');
  }
  for (const b of buttons()) {
    const bits = [];
    if (b.disabled) bits.push("disabled");
    if (b.getAttribute("aria-pressed") === "true") bits.push("pressed");
    const group = b.closest('[role="group"]');
    lines.push('button "' + nameOf(b) + '"' + (group ? ' in "' + nameOf(group) + '"' : "") + (bits.length ? " [" + bits.join(", ") + "]" : ""));
  }
  for (const f of fields()) lines.push('field "' + fieldLabel(f) + '" = "' + f.value + '"' + (f.disabled ? " [disabled]" : ""));
  return lines.join("\\n");
})()`;

const findButtonJs = (name, prefix, nth, group) => `(() => { ${IN_PAGE}
  const want = ${JSON.stringify(name)};
  const group = ${JSON.stringify(group ?? null)};
  const inGroup = (b) => group === null || nameOf(b.closest('[role="group"]') ?? document.body) === group;
  const hits = buttons().filter((b) => inGroup(b) && ${prefix ? "nameOf(b).startsWith(want)" : "nameOf(b) === want"});
  if (hits.length === 0) return { error: "no button named " + JSON.stringify(want) + "; have: " + buttons().map(nameOf).join(" | ") };
  const nth = ${nth === undefined ? "null" : Number(nth)};
  if (nth === null && hits.length > 1) return { error: hits.length + " buttons named " + JSON.stringify(want) + "; pass --nth N (0-based)" };
  const b = hits[nth ?? 0];
  if (!b) return { error: "no match at --nth " + nth };
  if (b.disabled) return { error: "button " + JSON.stringify(nameOf(b)) + " is disabled" };
  b.scrollIntoView({ block: "center" });
  b.click();
  return { clicked: nameOf(b) };
})()`;

const fillJs = (label, value, commit) => `(() => { ${IN_PAGE}
  const want = ${JSON.stringify(label)};
  const hits = fields().filter((f) => fieldLabel(f) === want);
  if (hits.length !== 1) return { error: hits.length + " fields labelled " + JSON.stringify(want) + "; have: " + fields().map(fieldLabel).join(" | ") };
  const f = hits[0];
  if (f.disabled) return { error: "field " + JSON.stringify(want) + " is disabled" };
  f.focus();
  const proto = f instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value").set.call(f, ${JSON.stringify(value)});
  f.dispatchEvent(new Event("input", { bubbles: true }));
  ${commit ? "f.blur();" : ""}
  return { filled: want, value: f.value };
})()`;

const textJs = `document.body.innerText`;
const namesJs = `(() => { ${IN_PAGE} return buttons().map((b) => ({ name: nameOf(b), disabled: b.disabled })); })()`;

async function open() {
  if (existsSync(pidFile)) {
    const pid = Number(readFileSync(pidFile, "utf8"));
    try {
      process.kill(pid, 0);
      die(`'${player}' already has Chrome (pid ${pid}); use another player name or close it`);
    } catch {}
  }
  if (!existsSync(join(RUN_DIR, "server.pid"))) die(`no server on port ${PORT}: run launch.sh first`);
  const url = rest[0] ?? `http://localhost:${PORT}`;
  rmSync(profileDir, { recursive: true, force: true });
  mkdirSync(profileDir, { recursive: true });
  const chrome = spawn(
    CHROME,
    [
      "--headless=new",
      `--user-data-dir=${profileDir}`,
      "--remote-debugging-port=0",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding",
      `--window-size=${PHONE.width},${PHONE.height}`,
      url,
    ],
    { detached: true, stdio: "ignore" },
  );
  chrome.unref();
  writeFileSync(pidFile, String(chrome.pid));
  const c = await connect();
  for (let i = 0; i < 100; i++) {
    const ready = await c.evaluate(`document.readyState === "complete" && !!document.querySelector("#root")?.children.length`).catch(() => false);
    if (ready) break;
    await sleep(100);
  }
  c.close();
  console.log(`opened '${player}' on ${url} (chrome pid ${chrome.pid})`);
}

async function run() {
  if (command === "open") return open();
  if (command === "close") {
    if (!existsSync(pidFile)) return console.log(`'${player}' has no Chrome`);
    const pid = Number(readFileSync(pidFile, "utf8"));
    try { process.kill(-pid); } catch { try { process.kill(pid); } catch {} }
    // Chrome writes to its profile on the way down; wait for it before removing the profile.
    for (let i = 0; i < 50; i++) {
      try { process.kill(pid, 0); } catch { break; }
      await sleep(100);
    }
    rmSync(pidFile, { force: true });
    rmSync(profileDir, { recursive: true, force: true, maxRetries: 5 });
    return console.log(`closed '${player}' (pid ${pid})`);
  }

  const c = await connect();
  try {
    switch (command) {
      case "snapshot":
        console.log(await c.evaluate(snapshotJs));
        break;
      case "text":
        console.log(await c.evaluate(textJs));
        break;
      case "click":
      case "click-prefix": {
        const nth = flag("--nth");
        const group = flag("--in");
        const r = await c.evaluate(findButtonJs(rest[0], command === "click-prefix", nth, group));
        if (r.error) die(r.error);
        console.log(`clicked "${r.clicked}"`);
        break;
      }
      case "fill": {
        const commit = has("--commit");
        const r = await c.evaluate(fillJs(rest[0], rest[1] ?? "", commit));
        if (r.error) die(r.error);
        console.log(`filled "${r.filled}" = "${r.value}"`);
        break;
      }
      case "wait": {
        const wants = [];
        for (let alt; (alt = flag("--or")) !== undefined; ) wants.push(alt);
        wants.unshift(rest[0]);
        const until = Date.now() + Number(rest[1] ?? 15000);
        while (Date.now() < until) {
          const text = (await c.evaluate(textJs)).toLowerCase();
          const names = (await c.evaluate(namesJs)).map((b) => b.name.toLowerCase());
          const seen = wants.find((w) => text.includes(w.toLowerCase()) || names.some((n) => n.includes(w.toLowerCase())));
          if (seen !== undefined) {
            console.log(`saw "${seen}"`);
            return;
          }
          await sleep(200);
        }
        die(`timed out waiting for ${wants.map((w) => `"${w}"`).join(" or ")}`);
        break;
      }
      case "wait-enabled": {
        const want = rest[0];
        const until = Date.now() + Number(rest[1] ?? 15000);
        while (Date.now() < until) {
          const names = await c.evaluate(namesJs);
          if (names.some((b) => b.name === want && !b.disabled)) {
            console.log(`"${want}" is enabled`);
            return;
          }
          await sleep(200);
        }
        die(`timed out waiting for "${want}" to be enabled`);
        break;
      }
      case "screenshot": {
        const path = rest[0] ?? die("screenshot needs a path");
        mkdirSync(dirname(path), { recursive: true });
        const { data } = await c.send("Page.captureScreenshot", { format: "png" });
        writeFileSync(path, Buffer.from(data, "base64"));
        console.log(`wrote ${path}`);
        break;
      }
      case "eval":
        console.log(JSON.stringify(await c.evaluate(rest[0]), null, 2));
        break;
      case "reload":
        await c.send("Page.reload");
        await sleep(1000);
        console.log(`reloaded '${player}'`);
        break;
      default:
        die(`unknown command: ${command}`);
    }
  } finally {
    c.close();
  }
}

run().catch((error) => die(error.message ?? String(error)));
