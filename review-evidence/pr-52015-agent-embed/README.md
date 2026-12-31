# PR #52015 UI Verification Evidence (macOS Chromium)

Scrubbed before/after screenshots captured on macOS (`darwin-arm64`) with Playwright Chromium (`chromium-1223`) for `nwverse/persona#52015` (Fixes #52016).

## 1. Multi-tab `<agent-embed>` height resize scroll anchoring

- `light-before.png` / `dark-before.png`: Without `persona:html-card-resize` anchoring (`atEnd` snaps viewport to bottom on tab growth, `scrollTop` jumped `+258px`).
- `light-after.png` / `dark-after.png`: With `AgentEmbed` + `ChatView` anchoring (`scrollTop` remained fixed with `0px` top-edge drift across tab growth and shrink).

## 2. `<label>` click focus `preventScroll` shim

- `label-light-before.png` / `label-dark-before.png`: Clicking `<label for="r2">` focused the visually hidden radio at `y=0`, jumping outer `scrollTop` from `850` to `396` (`-454px`).
- `label-light-after.png` / `label-dark-after.png`: With the capture-phase shim (`focus({ preventScroll: true, focusVisible: false })` on pointer clicks), outer `scrollTop` stayed at `850` (`0px` jump), `:focus-visible` stayed `false` on pointer click and `true` on keyboard/programmatic activation.
