# King Dark Mode

A Chrome extension that brings dark mode to every website, including the ones that never shipped one.

Plenty of sites still only come in bright white. King Dark Mode darkens them on the fly, leaves photos and videos looking natural, and stays out of the way on sites that are already dark.

## Features

- **Dark mode everywhere.** Works on any regular web page, including local files.
- **Natural-looking media.** Images, videos, canvases and embedded players (YouTube, Vimeo, Google Maps) keep their original colors instead of turning into negatives.
- **Respects native dark themes.** The extension checks whether a site already looks dark and skips it automatically. It remembers the result per site, so return visits are instant.
- **Per-site control.** Set each site to **Auto**, **Always** or **Never**, with a master switch to turn everything off at once.
- **Tunable look.** Brightness, contrast, sepia and grayscale sliders, applied live to open tabs.
- **Keyboard shortcuts.**
  - `Alt+Shift+D`: toggle dark mode for the current site
  - `Alt+Shift+G`: turn the extension on or off everywhere
- **Private by design.** No accounts, no analytics, no network requests. Settings live in your browser's local extension storage.

## How it works

King Dark Mode injects a small stylesheet into each page as early as possible, before the page first paints, to avoid a white flash.

1. **Inversion.** The page is inverted with a CSS filter, and its hues are rotated so colors keep their identity (a blue link stays blue, a red error stays red).
2. **Media correction.** Images, video and other media are inverted a second time, so they appear exactly as the site intended.
3. **Dark-site detection.** Once the page renders, the extension samples background colors at several points on the screen. If the page is already dark, the filter is removed. It keeps watching for theme switches, so toggling a site's own dark mode is picked up too.
4. **Live settings.** The popup and shortcuts write to extension storage, and every open tab reacts immediately. No reload needed.

## Tech stack

- Chrome Extension **Manifest V3**
- **TypeScript**, bundled with **Vite**
- No runtime dependencies

```
src/
  content/      Page-side engine: stylesheet builder, dark-site detection
  background/   Service worker: keyboard shortcuts, first-run setup
  popup/        Toolbar popup UI
  shared/       Settings model and the "should this site be dark?" decision
public/
  manifest.json
```

## Current limitations

The filter-based approach is fast and works on every site, but it has a few trade-offs:

- On the very first visit to a site that is already dark, the page may briefly appear inverted before detection kicks in.
- SVG images are inverted along with the page so dark icons stay visible, which means colorful SVG illustrations get inverted too.
- Background images set in a site's stylesheets (rather than inline on the element) are inverted along with the page.
- Chrome doesn't allow extensions to run on internal pages such as `chrome://` pages or the Chrome Web Store.

## Roadmap

- **Dynamic theme engine.** Rewrite each color on the page individually instead of inverting the whole page, for results that look hand-designed and preserve brand colors.
- Per-site slider settings
- Scheduled dark mode (for example, sunset to sunrise)
- Extension icon and Chrome Web Store release
