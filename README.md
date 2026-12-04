# Firebird Legacy · Ember

A warm, quiet identity for Firebird / LastWave Desktop: charcoal surfaces, ivory text, ember playback accents, and gold keyboard focus. An independent community theme by NONDEADER, not an official Firebird brand or logo.

Version **0.2.1** · plugin API **1** · minimum app version **2.6.0**.

![Library component preview](previews/library.png)

[Settings preview](previews/settings.png) · [Store preview](previews/store.png)

[View the complete 114-icon gallery](previews/icons.png)

## Install locally

In the plugin Store, choose **Install Local**, select **manifest.json, theme.css, and theme.js together**, and choose **Install & Activate**. All three files are needed for the custom icons. Folder installation can also be used if your app offers it. Disable the theme or activate another theme to restore the app's appearance and native icons.

## Design

- System sans serif for controls and track information; Firebird's bundled Space Grotesk for page and Now Playing headings, with a system fallback. Tabular numerals in track rows and player timestamps.
- Original 114-icon Legacy SVG pack, unchanged artwork colors, and circular profile pictures.
- 6px buttons, fields, and navigation items; pill chips and badges; 8px cards, menus, and dialogs; 4px tooltips and artwork. Toggles retain their native rounded tracks and circular thumbs.
- Ember edge markers for active navigation and playing tracks; warm gold for focus and selection.
- Deeper player bar with orange progress and a circular primary playback button with dark text.
- Opaque surfaces and modest shadows. No continuous animation, remote assets, or bundled fonts.

## Legacy icons

The original SVG drawings use a 24×24 grid, 1.75px strokes, and gently rounded caps and joins. Solid play/pause/skip symbols remain readable at small sizes; the music note has a feather-inspired stem. Utility icons retain familiar shapes. The gallery shows each icon in ivory at 16px, ember at 20px, and gold at 24px, rendered by the actual Firebird icon component.

The small `theme.js` script calls `LastWave.ui.registerIconPack(icons, pluginId)` and returns its unregister function. It uses no imports, network, storage, timers, or playback APIs. Icons inherit their surrounding control color. The CSS preserves filled liked hearts in track rows and the dock using the host's existing state labels. Disabling or switching themes removes the pack. This version does not replace the player bar, native window behavior, or Now Playing view.

The theme preserves the host's layout, virtual-list dimensions, playback interactions, window controls, and responsive behavior. Host-specific decorative pill badges and specialized controls retain their own shapes.

## Development previews

The fixture renders real Firebird components with fictional local track data. It installs the theme through Firebird's local plugin manager. It requires a neighboring Firebird checkout with its npm dependencies installed.

```sh
FIREBIRD_ROOT=/path/to/firebird node scripts/preview.mjs
# Open the printed URL. Ctrl+C stops the server.

FIREBIRD_ROOT=/path/to/firebird node scripts/check.mjs
# Requires Chromium and Node.js 22+. Set CHROMIUM_BIN if necessary.
```

Preview options: `?view=icons` (review gallery), `?view=settings`, `?view=store`, `?view=now-playing`, `?view=empty`, `?dialog&long`, `?collapsed`, `?zoom=1.25`, `?disabled`, and `?restore`.

Screenshots under `previews/` are component captures, not a live listening session. Packaged-app testing remains pending. The theme source is public; marketplace availability requires the registry PR to be merged.

## Marketplace updates

The community listing is prepared for [NONDEADER/firebird-legacy-ember](https://github.com/NONDEADER/firebird-legacy-ember). Submission uses an external entry in [lastwave-plugins](https://github.com/Clash-Projects/lastwave-plugins), pinned to the release's full 40-character commit SHA. Future updates require a new manifest version and date, a published commit, and a registry PR updating the matching metadata and SHA.

## Validation

Checked against Firebird's components using headless Chromium:

- Library, settings, store, now playing, empty queue, 800×600 layout, 125% UI scale, and a long README dialog: theme active and saved, with no horizontal document overflow. Track rows retain their 54px height.
- Real keyboard ArrowDown input: visible gold focus outline on the focused library row.
- All 114 host icon names are covered and produce SVG masks through Firebird's real registration path. Gallery specimens render through those masks at 16/20/24px. Liked hearts retain a distinct filled silhouette.
- Disable and re-enable: injected theme CSS and all icon registrations are removed and restored. Both survive a preview page reload.
- Dialog: 8px radius, scrollable content, stationary header, and height within the viewport.
- CSS parses; normal control typography matches the body font. Theme overrides do not target icon glyph fonts.
- Rendered controls use 6px corners, chips retain pills, and the dock play button is circular. Native switch tracks/thumbs remain rounded. Space Grotesk loads from the host's bundled font; a pointer-hover tooltip renders with a 4px radius and warm charcoal background.
- Primary, secondary, tertiary, and accent text on the hover surface, plus the filled primary button, exceed 4.5:1 contrast. This checks the defined palette pairs, not every possible app state.

The check command refreshes the three component screenshots and the tall icon gallery, then shuts down its browser and server. The gallery is a development review sheet, separate from the manifest's three 16:10 marketplace previews. Browser profiles use `/tmp/opencode` (create it first on another machine). Component checks do not establish packaged-app playback, app restart persistence, or compatibility with every future Firebird version. Future host icons not supplied by this pack fall back to the native renderer; hardcoded brand logos are not replaced.

MIT licensed. See [LICENSE](LICENSE).
