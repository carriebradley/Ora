# Ora reliability integration — proposed v560

Baseline: public `main` v559 `ae62229c88437c4c2db27286e7a48af6cbf63316`, with test-only async-wait correction `3b8de88bb276a74097bbecc9e3922573eb911400` already merged.

The candidate combines three independently proposed runtime fixes into **one** installed PWA version advance from v559 to v560. This reduces repeated update prompts and avoids deploying mismatched app/worker version markers.

## Scope
- Saved PDF/EPUB full-reader and inline search ignores case, accents and composed/decomposed Unicode differences. The saved book bytes and bookmark are unchanged. Regression uses a fictional EPUB.
- New service-worker installation fetches shell assets with `cache: 'reload'`, bypassing the browser HTTP cache when creating a versioned offline shell. It does not reconfigure existing local book storage or downloaded readings.
- Roman Office Scripture failures are labeled according to connectivity. An online failure offers Retry, retaining already saved segments; an offline failure is retried on the next online event. Retry focus returns to the control after failure or to the loaded text after success. The synthetic Node test does not fetch real Scripture.

## Verification needed before merge
- Full Node and Python importer regressions, Chromium audit, and WebKit smoke on the **exact combined PR head**.
- Enforce matching `APP_BUILD` and `sw.js` V and test the full PWA shell manifest.
- After merge, check Verify Ora, WebKit and Pages for the **same final main SHA**.
- Human installed-iPhone Safari, VoiceOver, local PDF/EPUB and update/offline acceptance remain required for V1.

## Known limitations (not solved by this integration)
- A partially downloaded next release can still mix old and new online scripts while a shell file fails. The larger atomic-build patch has a regular-release extra-tap UX cost; review separately with targeted browser acceptance.
- An HTTP-successful but incomplete Bible API verse response still needs source-aware completeness verification; the separate Retry v3 range check was not bundled because its endpoint ambiguity can accept shortened text.
- Repeated generic chapter titles and Back navigation in saved EPUBs remain open. Accented search alone does not fix them.
- Publication rights, verified liturgical source coverage, and owner-device acceptance are unresolved; a green test is not ecclesiastical text certification.

Draft evidence: PRs #333 (Unicode), #334 (fresh installation), #335 (Office retry/reconnect), and merged PR #332 (effective waits). The separate drafts are review artifacts and **must not be merged again** after this combined change is accepted.

## Release coordination
Draft sacred-art PR #331 currently proposes v560 on an older base; it must be rebased and renumbered after this release to avoid service-worker version reuse.
