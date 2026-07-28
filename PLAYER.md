# PLAYER.md — Forged Tools step-player contract

Scope: every Forged Tool whose deterministic engine produces a worked, step-by-step
solution (LP tableaus, truss solutions, algebra walkthroughs) emits a **StepScript** —
a JSON document — and hands it to the shared **step player** for click-through
presentation. This file defines the StepScript format, the ownership split between
player and domain, and the API of the reference implementation
(`step-player.js` + `step-player.css`, vendored next to `forged.css`).

Files and load order on a host page:

1. `forged.css` — required first; supplies the `--fk-*` tokens and the
   `.fk-card` / `.fk-btn` / `.fk-chip` classes the player chrome reuses.
2. `step-player.css` — player chrome + the four highlight classes.
3. `step-player.js` — defines `window.FkStepPlayer`. No dependencies, no build step.
4. KaTeX (optional, host's choice) — if the host page loads KaTeX auto-render
   (`window.renderMathInElement`), the player invokes it on the narration node
   after every step; otherwise narration renders as plain HTML.

## StepScript format

```json
{
  "tool": "lp-lab",
  "problemId": "dakota",
  "title": "Dakota Furniture — simplex walkthrough",
  "concepts": {
    "ratio-test": { "label": "Minimum ratio test", "url": "https://..." }
  },
  "steps": [
    {
      "id": "s1",
      "title": "Choose the entering variable",
      "narration": "<p>HTML; may contain KaTeX delimiters \\(x_1\\) for the host page to render.</p>",
      "concepts": ["ratio-test"],
      "highlights": [
        { "target": "col-x1", "kind": "focus" }
      ],
      "payload": { }
    }
  ]
}
```

### Top-level fields

| Field | Type | Req | Meaning |
|---|---|---|---|
| `tool` | string | yes | Tool slug (e.g. `lp-lab`, `statics-tutor`). Identifies the emitting engine. |
| `problemId` | string | yes | Stable id of the problem instance within the tool. |
| `title` | string | yes | Human-readable script title. |
| `concepts` | object | no | Map `key -> { label, url }`. Referenced by `steps[].concepts`. |
| `steps` | array | yes | Ordered, non-empty. The player presents them in array order only. |

### Step fields

| Field | Type | Req | Meaning |
|---|---|---|---|
| `id` | string | yes | Unique within the script. The player writes it to `data-fk-step-active` on the container. |
| `title` | string | yes | Shown in the player head next to the counter. |
| `narration` | string | yes | HTML fragment; assigned via `innerHTML` to the narration panel. May contain KaTeX delimiters (`\(..\)`, `$$..$$`, `\[..\]`). |
| `concepts` | array of strings | no | Keys into the top-level `concepts` map; rendered as outbound chips under the narration. Unknown keys are skipped silently. |
| `highlights` | array | no | `{ target, kind }` items. `kind` ∈ `focus \| pulse \| dim \| reveal` (unknown kinds fall back to `focus`). `target` semantics are **domain-local** — the player never resolves them itself; the domain may pass them to `FkStepPlayer.applyHighlights`. |
| `payload` | object | no | Opaque domain render data. The player never reads or interprets it; it reaches the domain untouched inside the `step` argument of the render callback. |

Unknown fields at any level are permitted and ignored by the player
(forward compatibility). Scripts are plain data: no functions, no DOM references.

### Contract rules

* **Determinism.** Engines generate scripts deterministically: same problem input →
  byte-identical script (stable step ids, stable ordering, no timestamps or random
  ids). Scripts are regenerable intermediates; the engine, not the JSON, is the
  source of truth.
* **Ownership split.** The player owns navigation (buttons + ArrowLeft/ArrowRight),
  the step counter, the progress bar, the narration panel, the concept chips, and the
  `data-fk-step-active` attribute on its container. The domain owns the canvas: all
  canvas drawing happens inside the `render` callback. The player never touches
  domain DOM.
* **Domain-local semantics.** `payload` contents and `highlights[].target` strings
  mean whatever the emitting tool decides. Two tools may use the same target string
  for unrelated things; nothing shared depends on their meaning.
* **Concept URL verification.** Every `concepts[*].url` must be verified live —
  HTTP 200, or a 30x chain resolving to 200 — before a script ships. Re-verify when
  regenerating scripts; a script with a dead concept link does not ship.

## Player API (`step-player.js`)

```js
const player = FkStepPlayer.mount(containerEl, script, {
  render: (step, index, prevIndex) => { /* draw the canvas */ },  // required
  onConcept: (key, concept, event) => { /* optional click hook */ }
});
```

* `mount` validates the script (object, non-empty `steps`, unique ids — throws on
  violation), replaces `containerEl`'s content with the player chrome, and
  immediately shows step 0.
* `render` fires on **every** navigation, including the initial mount. `prevIndex`
  is the previously shown index, `-1` on the initial call. The render callback is
  the only place the canvas changes; it receives the full step object, `payload`
  and `highlights` included.
* `onConcept` fires on concept-chip click in addition to the default outbound
  navigation (chips are `<a target="_blank" rel="noopener">`); it does not replace it.
* KaTeX: after setting narration `innerHTML`, the player calls
  `window.renderMathInElement(narrationNode, { delimiters: [$$, \[..\], \(..\)], throwOnError: false })`
  if that function exists. Single-`$` delimiters are not enabled.
* Keyboard: ArrowLeft / ArrowRight navigate document-wide, except when focus is in
  an input, textarea, select, or contenteditable element, or a modifier key is held.
  One shared document listener serves every mounted player; with several players on
  a page, exactly one navigates per keypress. Routing order: the player whose
  container contains the event target; otherwise the active player — the last one
  whose container received a pointerdown or focusin; otherwise the first-mounted
  player.
* Registry sweep (self-healing, added 2026-07-28): before registering a mount and
  before routing any arrow keypress, the shared router evicts registrations whose
  container is no longer document-connected (`Node.isConnected`; falls back to
  `document.documentElement.contains`, and never evicts when connectivity is
  undeterminable). A mount into a container that already hosts a player also
  evicts that container's previous registration. Consequence: a player torn down
  externally (container removed or replaced via a parent's `innerHTML`) without
  `destroy()`, or shadowed by a re-mount without `destroy()`, cannot capture or
  dead-end arrow keys — live players keep keyboard routing, and the document
  listener detaches once no live registration remains.
* Returned controller: `{ goTo(i), next(), prev(), index(), step(), destroy() }`.
  `destroy()` deregisters the player from the shared key listener (the listener
  itself is removed when the last player deregisters), removes the container's
  activation listeners, hands active status to the first remaining player (or
  none), and removes the container attribute and the chrome. Repeated calls are
  no-ops.

### Teardown — call destroy(), do not rely on the sweep

`destroy()` is the contract's only correct teardown. Call it **before** removing
or replacing the player's container (including any `parent.innerHTML = ...` that
contains it) and **before** mounting a second player into the same container.
The registry sweep only repairs *keyboard routing* after an incorrect teardown;
it does not neutralize the abandoned controller. A controller whose container
was re-mounted over still responds to direct `goTo`/`next`/`prev` calls by
writing `data-fk-step-active` and invoking its old render callback; a controller
whose container left the document still mutates its detached nodes if called.
Drop all references to a controller after external teardown, or avoid the
situation entirely by destroying first.

### Highlight helper

```js
FkStepPlayer.applyHighlights(rootEl, step.highlights);
```

Optional — domains may use it from their render callback or ignore it and highlight
their own way. Behavior:

1. Clears all four `fk-hl-*` classes on and under `rootEl`.
2. For each `{ target, kind }`: resolves `target` first as
   `[data-fk-target="<target>"]`, then — if nothing matched — as a raw CSS selector
   scoped to `rootEl`. Invalid selectors match nothing (never throw).
3. Adds class `fk-hl-focus`, `fk-hl-pulse`, `fk-hl-dim`, or `fk-hl-reveal`.
   Pulse/reveal force a reflow before re-adding so the animation restarts.

The convention for canvas markup is therefore: give addressable elements a
`data-fk-target="<name>"` attribute and reference `<name>` from
`highlights[].target`.

### Styling (`step-player.css`)

All colors derive from `--fk-*` tokens. Nav buttons carry `.fk-btn`, the narration
panel `.fk-card`, concept chips `.fk-chip` (classes added by the player JS), so the
chrome inherits the brand automatically. Highlight classes use outline, box-shadow,
and opacity only, so they compose with arbitrary canvas elements. Under
`prefers-reduced-motion: reduce`, pulse and reveal animations are disabled; pulse
degrades to a steady focus-style ring, reveal to instant visibility.

## Reference page

`player-demo.html` exercises the full contract with a canned 5-step script (solving
`2x + 3 = 11`) and a div-grid canvas addressed via `data-fk-target` — no domain
engine involved. A second canned 3-step script mounts a second player on the same
page to exercise the multi-player keyboard routing. It is the copy-paste starting
point for wiring a tool to the player.
Live: <https://arathindustries.github.io/forged-kit/player-demo.html>

## Test harness

`tests/player_tests.js` — Node smoke harness (no browser, no dependencies; fake
DOM covering only the surface the player touches). Run `node tests/player_tests.js`;
`FK_PLAYER_PATH=<file>` points it at an alternate player build. Scenarios: S1–S8
cover shared-router behavior (mount/activation/destroy ordering, listener
attach/detach hygiene, tier routing); S9–S11 cover the registry sweep
(double-mount without destroy, external innerHTML teardown without destroy,
leaked-entry eviction on the next mount). 38 assertions; exits non-zero on any
failure.
