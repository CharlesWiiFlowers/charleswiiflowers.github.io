# Portfolio

This is my new portfolio :3

## Site configuration

Site-level options live in `src/data/config.json`:

- `theme.default`: theme for first-time visitors, as `<family>-<mode>` (e.g. `christmas-system`, `original-dark`).
- `theme.families`: which theme families appear in the Theme menu, in order. Each one gets Dark, Light and System options.
- `families.<id>`: per-family label, browser `theme-color`, background particles (`stars` or `snow`, label, icon, colors) and the ambient easter eggs (`ambientObjects`, ids from `src/ambient/registry.ts`).
- `particles.enabledByDefault`: whether the background particles start on (reduced-motion users still start with them off).

Palette tokens for each family are in `src/index.css` (`html[data-season="<id>"]`).
