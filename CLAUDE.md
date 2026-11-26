# gbdnx: project rules

Weight, balance and performance web app for G-BDNX (Grumman AA-1B) and the other aircraft at Eshott. Vite,
Svelte 5 and TypeScript. Every push to `main` deploys to https://gbdnx.github.io through GitHub Actions.
`npm test` and `npm run build` must pass before every commit.

## Palette: G-BDNX's livery, not EachWayEdge

Owner, 26 Nov 2026: *"Change the UI from a direct copy of eachwayedge's and make it use G-BDNX's paint colours. You can find a good photo of it on wikipedia for AA1"*.

The colours come from G-BDNX's paint in this photo:
https://commons.wikimedia.org/wiki/File:Grumman.aa-1b.trainer.g-bdnx.arp.jpg (Adrian Pingstone, Kemble, July
2005, public domain). Sampled colours: white airframe, fin blue `#4A84A8`, navy cowling `#374F8A` and
shaded navy spinner `#273264`.

- The dark theme is built on the navy and the light theme on the white. In both themes the accent is a shade
  of the fin blue. It fills primary buttons and the selected tab.
- Go is green and no-go is red. Caution is amber (`--warn`) and never the accent.
- The tokens are in `src/app.css`. The light theme is defined twice: system-follow and forced override. The
  browser-bar colours are in `index.html`, `vite.config.ts` and the theme effect in `src/App.svelte`. The icon
  colours are in `scripts/make-icons.mjs` (`npm run icons`).
- WCAG AA on every pair: text at least 4.5:1, control borders (`--control`) and chart marks at least 3:1.
- The header thumbnail `public/g-bdnx.jpg` is a crop of the same photo. Its credit is under Photo in the
  Sources section.

## No edge bars

No coloured border, stripe or band along one side of anything: callouts, cards, tabs, nav, images. Don't imitate
the aircraft's cheatline either. Mark emphasis with a fill, bold text or a heading. A 1px divider between two
cells is fine.

## Copy

Every string a person reads goes through the `copy-review` skill (THE CHECK in `~/.claude/COPY-STYLE-GUIDE.md`,
then two fresh reviewers) before it ships. UI strings live in `src/lib/strings.ts`.

## Data provenance

- Every weight, arm, limit, distance and runway figure comes from a named source (flight manual, TCDS, weight
  schedule, CAA, AIP or the operator) and keeps its source note.
- The research notes are in `research/`. `research/scope.md` and `research/poh-sources/` are not committed.
- The UI never names the owner or gives their role. Never store personal names or addresses from G-INFO.
