/* ==========================================================================
   forged-kit — tests/player_tests.js
   Smoke harness for step-player.js keyboard routing and registry hygiene.
   Fake DOM: only the surface the player touches. No browser required.

   Run:      node tests/player_tests.js
   Against an arbitrary player build (e.g. a pre-fix snapshot):
             FK_PLAYER_PATH=/path/to/step-player.js node tests/player_tests.js

   Scenarios S1-S8 originate from the 2026-07-25 review stub (22 assertions,
   shared-router behavior). S9-S11 turn that review's two latent findings
   into executable spec:
     S9  double-mount into the same container without destroy() — the new
         mount must own keyboard routing; the previous mount is evicted.
     S10 external teardown (container removed via parent innerHTML) without
         destroy() — the dead entry must not shadow or keyboard-deaden live
         players; the document listener detaches when nothing live remains.
     S11 a leaked (disconnected) entry must be swept on the next mount.
   ========================================================================== */
"use strict";

var path = require("path");
var PLAYER_PATH = process.env.FK_PLAYER_PATH ||
  path.join(__dirname, "..", "step-player.js");

var attachCount = 0, detachCount = 0;
var docKeyHandlers = [];
var docRoot = null; /* set after makeNode exists; used by isConnected */

function makeNode(tag) {
  var node = {
    nodeType: 1,
    tagName: (tag || "div").toUpperCase(),
    children: [],
    parentNode: null,
    listeners: {},
    attrs: {},
    style: {},
    className: "",
    textContent: "",
    hidden: false,
    disabled: false,
    type: "",
    isContentEditable: false,
    appendChild: function (c) { c.parentNode = node; node.children.push(c); return c; },
    addEventListener: function (t, f) { (node.listeners[t] = node.listeners[t] || []).push(f); },
    removeEventListener: function (t, f) {
      var a = node.listeners[t] || []; var i = a.indexOf(f);
      if (i >= 0) a.splice(i, 1);
    },
    setAttribute: function (k, v) { node.attrs[k] = String(v); },
    removeAttribute: function (k) { delete node.attrs[k]; },
    contains: function (other) {
      var cur = other;
      while (cur) { if (cur === node) return true; cur = cur.parentNode; }
      return false;
    },
    classList: {
      add: function () {
        for (var i = 0; i < arguments.length; i++) {
          if (node.className.indexOf(arguments[i]) < 0) node.className += " " + arguments[i];
        }
      },
      remove: function () {
        for (var i = 0; i < arguments.length; i++) {
          node.className = node.className.replace(arguments[i], "");
        }
      }
    },
    fire: function (type) {
      (node.listeners[type] || []).slice().forEach(function (f) { f({ type: type, target: node }); });
    }
  };
  var html = "";
  Object.defineProperty(node, "innerHTML", {
    get: function () { return html; },
    set: function (v) {
      html = v;
      node.children.forEach(function (c) { c.parentNode = null; });
      node.children.length = 0;   /* real innerHTML="" detaches children */
    }
  });
  /* real-DOM Node.isConnected: true iff attached to the document tree */
  Object.defineProperty(node, "isConnected", {
    get: function () { return !!docRoot && docRoot.contains(node); }
  });
  return node;
}

docRoot = makeNode("html");
var body = makeNode("body");
docRoot.appendChild(body);

globalThis.document = {
  documentElement: docRoot,
  createElement: function (t) { return makeNode(t); },
  addEventListener: function (type, f) {
    if (type === "keydown") { docKeyHandlers.push(f); attachCount++; }
  },
  removeEventListener: function (type, f) {
    if (type === "keydown") {
      var i = docKeyHandlers.indexOf(f);
      if (i >= 0) { docKeyHandlers.splice(i, 1); detachCount++; }
    }
  }
};

function fireKey(key, target) {
  var ev = {
    key: key, target: target,
    altKey: false, ctrlKey: false, metaKey: false,
    defaultPrevented: false,
    preventDefault: function () { ev.defaultPrevented = true; }
  };
  docKeyHandlers.slice().forEach(function (f) { f(ev); });
  return ev;
}

var FkStepPlayer = require(PLAYER_PATH);
console.log("player under test: " + PLAYER_PATH);

function makeScript(n, name) {
  var steps = [];
  for (var i = 0; i < n; i++) steps.push({ id: name + "-s" + i, title: "t" + i, narration: "<p>x</p>" });
  return { tool: "stub", problemId: name, title: name, steps: steps };
}
var noopRender = function () {};

function mkContainer() { var c = makeNode("section"); body.appendChild(c); return c; }

var failures = 0;
function check(label, actual, expected) {
  var ok = actual === expected;
  if (!ok) failures++;
  console.log((ok ? "PASS" : "FAIL") + "  " + label + "  (actual=" + actual + " expected=" + expected + ")");
}

/* ---- Scenario 1: three players, keydown outside all, no activation ---- */
var c1 = mkContainer(), c2 = mkContainer(), c3 = mkContainer();
var p1 = FkStepPlayer.mount(c1, makeScript(9, "p1"), { render: noopRender });
var p2 = FkStepPlayer.mount(c2, makeScript(9, "p2"), { render: noopRender });
var p3 = FkStepPlayer.mount(c3, makeScript(9, "p3"), { render: noopRender });
check("S1 one shared listener after 3 mounts (attachCount)", attachCount, 1);
check("S1 live keydown handler count", docKeyHandlers.length, 1);
fireKey("ArrowRight", body);
check("S1 keydown outside -> first-mounted p1 advances", p1.index(), 1);
check("S1 p2 untouched", p2.index(), 0);
check("S1 p3 untouched", p3.index(), 0);

/* ---- Scenario 2: pointerdown activates p2 ---- */
c2.fire("pointerdown");
fireKey("ArrowRight", body);
check("S2 after pointerdown c2, keydown -> p2", p2.index(), 1);
check("S2 p1 unchanged", p1.index(), 1);

/* ---- Scenario 3: destroy middle+active p2; keydown -> first remaining ---- */
p2.destroy();
fireKey("ArrowRight", body);
check("S3 destroyed-active handoff: p1 advances", p1.index(), 2);
check("S3 p3 not advanced", p3.index(), 0);
check("S3 dead p2 frozen", p2.index(), 1);

/* ---- Scenario 4: activate p3 via focusin, destroy it; route to first remaining ---- */
c3.fire("focusin");
p3.destroy();
fireKey("ArrowRight", body);
check("S4 activated-then-destroyed p3: route to p1, not dead p3", p1.index(), 3);
check("S4 p3 frozen", p3.index(), 0);

/* ---- Scenario 5: destroy last player; listener detaches; keydown inert ---- */
p1.destroy();
check("S5 listener detached after last destroy", docKeyHandlers.length, 0);
check("S5 detachCount", detachCount, 1);
var evDead = fireKey("ArrowRight", body);
check("S5 keydown after all destroyed not preventDefaulted", evDead.defaultPrevented, false);

/* ---- Scenario 6: mount after all destroyed re-attaches exactly once ---- */
var c4 = mkContainer();
var p4 = FkStepPlayer.mount(c4, makeScript(9, "p4"), { render: noopRender });
check("S6 re-attach exactly once (attachCount total)", attachCount, 2);
check("S6 live handler count", docKeyHandlers.length, 1);
fireKey("ArrowRight", body);
check("S6 fresh player reachable with no activation", p4.index(), 1);

/* ---- Scenario 7: target inside container wins tier-1 ---- */
var inner = makeNode("span");
c4.appendChild(inner);
fireKey("ArrowRight", inner);
check("S7 keydown targeted inside c4 -> p4", p4.index(), 2);
fireKey("ArrowLeft", inner);
check("S7 ArrowLeft inside c4 -> p4 back", p4.index(), 1);

/* ---- Scenario 8: double destroy is a no-op ---- */
p4.destroy();
p4.destroy();
check("S8 double destroy: detach balanced (detachCount)", detachCount, 2);
check("S8 no handlers left", docKeyHandlers.length, 0);

/* ---- Scenario 9: double-mount same container WITHOUT destroy() ----
   Spec (review finding 6, 2026-07-25): the second mount evicts the first
   from keyboard routing. The live (second) player owns all three routing
   tiers; the zombie never advances. */
var c9 = mkContainer();
var pA = FkStepPlayer.mount(c9, makeScript(9, "pA"), { render: noopRender });
var pB = FkStepPlayer.mount(c9, makeScript(9, "pB"), { render: noopRender });
check("S9 live handler count after double mount", docKeyHandlers.length, 1);
fireKey("ArrowRight", body);
check("S9 keydown outside -> live pB advances", pB.index(), 1);
check("S9 zombie pA frozen", pA.index(), 0);
var inner9 = makeNode("span");
c9.appendChild(inner9);
fireKey("ArrowRight", inner9);
check("S9 keydown inside shared container -> live pB", pB.index(), 2);
check("S9 zombie pA still frozen", pA.index(), 0);
c9.fire("pointerdown");
fireKey("ArrowRight", body);
check("S9 after pointerdown, keydown -> live pB", pB.index(), 3);
check("S9 data-fk-step-active holds live pB's step id",
  c9.attrs["data-fk-step-active"], "pB-s3");
pB.destroy();
pA.destroy(); /* destroy() on the evicted controller stays a safe no-op-ish teardown */
check("S9 no handlers left after both destroys", docKeyHandlers.length, 0);

/* ---- Scenario 10: external teardown (parent innerHTML) WITHOUT destroy() ----
   Spec (review finding 7, 2026-07-25): a registered entry whose container
   left the document must not shadow live players or eat arrow keys. */
var wrapE = makeNode("div"); body.appendChild(wrapE);
var cE = makeNode("section"); wrapE.appendChild(cE);
var wrapF = makeNode("div"); body.appendChild(wrapF);
var cF = makeNode("section"); wrapF.appendChild(cF);
var pE = FkStepPlayer.mount(cE, makeScript(9, "pE"), { render: noopRender });
var pF = FkStepPlayer.mount(cF, makeScript(9, "pF"), { render: noopRender });
cE.fire("pointerdown");            /* pE is the active player... */
wrapE.innerHTML = "";              /* ...then its container is torn out externally */
fireKey("ArrowRight", body);
check("S10 keydown after external teardown -> live pF advances", pF.index(), 1);
check("S10 dead pE frozen", pE.index(), 0);
check("S10 live handler count (dead entry evicted, pF remains)", docKeyHandlers.length, 1);
wrapF.innerHTML = "";              /* tear out the last live container too */
var evGone = fireKey("ArrowRight", body);
check("S10 listener detached once nothing live remains", docKeyHandlers.length, 0);
check("S10 keydown with no live players not preventDefaulted", evGone.defaultPrevented, false);

/* ---- Scenario 11: leaked (disconnected) entry swept on next mount ---- */
var wrapG = makeNode("div"); body.appendChild(wrapG);
var cG = makeNode("section"); wrapG.appendChild(cG);
var pG = FkStepPlayer.mount(cG, makeScript(9, "pG"), { render: noopRender });
wrapG.innerHTML = "";              /* leak pG's entry; no keydown in between */
var cH = mkContainer();
var pH = FkStepPlayer.mount(cH, makeScript(9, "pH"), { render: noopRender });
fireKey("ArrowRight", body);
check("S11 keydown outside -> fresh pH advances, not the leaked entry", pH.index(), 1);
check("S11 leaked pG frozen", pG.index(), 0);
check("S11 live handler count after sweep + new mount", docKeyHandlers.length, 1);
pH.destroy();

console.log(failures === 0 ? "\nALL CHECKS PASSED" : "\n" + failures + " CHECK(S) FAILED");
process.exitCode = failures === 0 ? 0 : 1;
