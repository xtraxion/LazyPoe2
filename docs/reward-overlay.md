# Manual reward price overlay

## Scope

Native LazyPoe2 implementation. No source or assets are copied from PoeAncientsPriceHelper.
The existing configurable screen-read shortcut (default Alt+B) requests one screen capture.
Options → Experimental → Screen recognition language selects English, German, French or Spanish
independently of the interface. A Windows OCR language pack may be required.

German price-name matching uses the existing EE2-derived `modData.de.bases`; English snapshot keys
remain the price identifiers. Unknown, ambiguous and unavailable matches are not given invented prices.
The labels close after game input, focus loss or 60 seconds. Lifecycle checks do not capture screenshots.

## Independent module boundaries

- Capture / OCR: `src-tauri/src/ocr.rs`.
- Manual orchestration: `screen_read` in `src-tauri/src/lib.rs`.
- Input / label lifecycle: `src-tauri/src/{hotkeys,labels}.rs`.
- OCR-to-price identifiers: `src/item/reward-names.ts`, a pure module without I/O or timers.
- Price source and cache: existing `src/prices.ts` and `src-tauri/src/prices.rs`.
- Presentation adapter: `showPriceLabels` in `src/views/OverlayView.vue`.

## Tracking Helper main

Reference project: https://github.com/pedro-quiterio/PoeAncientsPriceHelper

Changes from that C# project cannot be git-merged into this Rust/TypeScript implementation.
Review its release notes as requirements, then implement the relevant behavior independently:

1. Record the reference release/commit and desired observable behavior in a local issue.
2. Assign the change to one boundary above; do not import the other application's updater or settings.
3. Add independently authored OCR-line fixtures and expected results before adapting the matcher.
4. Preserve English snapshot identifiers, original screen geometry, unknown results and exact gem levels.
5. Run reward matcher regressions, the complete frontend suite/build, then Windows Rust tests/clippy.
6. Validate actual screenshots, language packs, monitor DPI and focus on Windows before claiming runtime support.

Initial scope does not include continuous scanning, calibration UI, Ritual chimes or Island Rumours.
French/Spanish OCR selection alone does not establish translated price-name matching for those languages.

## Verification

`npx vitest run src/item/screen-read.test.ts src/item/ocr-gem-rewards.test.ts src/item/reward-names.test.ts`

`npm test && npm run build`

On Windows: `cargo test --manifest-path src-tauri/Cargo.toml --locked`, then
`cargo clippy --manifest-path src-tauri/Cargo.toml --locked --all-targets`.

Manual test: select Deutsch, focus a German reward list, press the configured screen-read shortcut,
check price labels and quantities, then scroll or click: labels must disappear without another screenshot.
Repeat with a new shortcut press. An unsupported or ambiguous reward must not receive a guessed quote.
