# Third-party code

## React Bits (https://reactbits.dev, https://github.com/DavidHDev/react-bits)

Licence: **MIT + Commons Clause**. We may use, copy and modify the components as part of this app. We may not sell,
sublicense or redistribute the components themselves (alone, in a bundle or as a port). They stay inside `apps/web/components/reactbits/`
and are not published as a package.

Copied from `src/ts-tailwind` on 22 Dec 2026, unmodified apart from the notes below:

| Component | Where it is used | Phase |
| --- | --- | --- |
| `BorderGlow` | The paste bar's edge glow, in the palette (lavender, cantaloupe, lemon) | 2 |
| `CountUp` | The readiness ring number (counts up to "n" of 8) | 2 |
| `Folder` | Project cards on Home (the folder opens on hover) | 5 |
| `TextLoop` | Landing page: the vague words on a looping wave | 8 |
| `Magnet` | Landing page buttons pull toward the pointer | 8 |
| `ClickSpark` | Landing page: sparks where you click | 8 |

Runtime dependencies added for them: `motion`, and `gsap` (used by `TextLoop`).
`CountUp` already respects `prefers-reduced-motion`. The vendored folder is excluded from linting so it stays as published.

### Verified on 22 Dec 2026: which names from the plan exist

The component names in `BUILD_PROMPT.md` §10 came from the team's notes. Checking the repository showed most of them are **not React Bits components**
(`prompt-bar`, `comet-dial`, `lattice-loader`, `warm-tooltip`, `status-mark`, `glide-select`, `swipe-row`, `hold-button`,
`sling-button`, `fold-send`, `bell-toggle`, `slosh-gauge`, `activity-ribbon`, `thought-line`, `refine-frame`, `mention-deck`).
Real components that match the same jobs are chosen per phase, see `DECISIONS.md`.

Real names in the library that we plan to use: `Folder` (Home project folders), `MagicBento` (landing), `Waves` (landing background),
`TechText` (labels), `SpotlightCard`, `Stepper` (new-project steps), `AnimatedList` (message lists), `GlareHover`, `Magnet`, `ClickSpark`, `Counter`.
