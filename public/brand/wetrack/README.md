# wetrack — brand kit / Shared Track

Approved geometric lowercase identity for WeTrack. This package preserves the custom lettering and the connected-track "w" from the approved concept. All SVGs use vector paths; no fonts, web services, or external dependencies are required to display them.

## 1. Choose the correct asset

| Surface | Recommended file |
| --- | --- |
| White/light website header | `wordmarks/wordmark-light.svg` |
| Dark website header | `wordmarks/wordmark-dark.svg` |
| Automatically follow device color scheme | `web/wordmark-auto.svg` |
| App-controlled color theme | Explicit light/dark SVGs (do not rely on OS theme) |
| Single-color black, blue or white | `wordmarks/wordmark-black.svg`, `wordmark-blue.svg`, `wordmark-white.svg` |
| Header over cobalt background | `wordmarks/wordmark-on-blue.svg` |
| Compact navigation/sidebars | `marks/mark-blue.svg` or `marks/mark-light-blue.svg` |
| Avatar, workspace picker, app button | `icons/icon-blue.svg` |
| Flexible vertical brand placement | `wordmarks/stacked-light.svg` or `stacked-dark.svg` |
| Browser favicon | `web/favicon.svg` and `web/favicon.ico` |
| Apple home screen | `web/apple-touch-icon.png` (180×180, opaque square) |
| Installable website / PWA | `web/pwa-192.png`, `web/pwa-512.png`, maskable and monochrome variants |
| iOS/Android/general app icon artwork | `app/app-icon-1024.png` and platform-size exports |
| Social sharing preview | `social/open-graph-light.png` or `open-graph-dark.png` (1200×630) |
| Social avatar | `social/profile-1080.png` |
| Social covers | Matching light/dark X, LinkedIn and YouTube banner files |

All wordmarks and standalone marks are transparent unless their filenames explicitly identify an opaque social or app asset. SVG is preferred for the web; PNG is provided for tools that require raster images. The native app source is a full-bleed square so the app platform can apply its own outer mask. Android adaptive icons may require separate platform-specific foreground/background layers; these exports are source artwork, not a complete native app resource bundle.

## 2. Brand colors

| Role | Hex |
| --- | --- |
| Primary blue | #2360E6 |
| Dark-mode blue | #6EA1FF |
| Ink | #161616 |
| Snow | #F5F5F5 |
| White | #FFFFFF |
| Dark canvas | #0E0E0E |

## 3. Standard HTML

Assuming the kit is hosted under `/brand/wetrack/`:

```html
<!-- Standalone transparent SVG follows the OS preference. -->
<img src="/brand/wetrack/web/wordmark-auto.svg"
     alt="WeTrack" width="156" height="34" />

<link rel="icon" href="/brand/wetrack/web/favicon.ico" sizes="16x16 32x32 48x48" />
<link rel="icon" type="image/svg+xml" href="/brand/wetrack/web/favicon.svg" />
<link rel="apple-touch-icon" href="/brand/wetrack/web/apple-touch-icon.png" sizes="180x180" />
```

For an app with a theme toggle, select the explicit light or dark wordmark based on the app's actual theme. The `*-currentcolor.svg` assets are intended for **inline** SVG; an external image does not inherit the parent element's text color.

For PWAs, merge `web/manifest-icons.json` into your own manifest's `icons` array. Keep the app's name, start URL, permissions, theme and routing settings. The blue icon and white mark are retained for cross-platform consistency.

For social previews, use an absolute publicly accessible URL to the selected Open Graph or X image in your existing page metadata.

## 4. Usage guidelines

- Preserve the aspect ratio. Do not stretch, skew, rotate, or redraw the lettering.
- Prefer at least 120px width for the complete wordmark; switch to the symbol for tighter placements.
- Leave clear space around the logo. The padded SVGs provide a ready-to-use margin; do not crop into the letters.
- Use the standalone mark or a square app icon for 16–48px placements rather than shrinking the wordmark.
- Use dark and light variants on suitable contrasting backgrounds. Use solid white or black for one-color reproduction.
- Avoid gradients, shadows, outlines around the existing strokes, and extra decorative marks.
- Use the white mark on the brand blue tile for favicons and app icons.
- The optional stacked lockup is suitable for splash pages and social graphics, not compact navbar headers.

## 5. Brand story

Trust: consistent geometry and a stable baseline. Productivity: continuous, unbroken tracks. Quality: careful, repeatable construction. Quantity: modular forms suggest scalability. Teamwork: connected tracks sharing a center. Timeline: the rising final stem suggests forward progress.

## 6. Reuse and maintenance

Open `preview.html` locally to inspect the kit. The approved SVG master is preserved separately at `public/brand/geometric/wordmark.svg` in the WeTrack repository. To regenerate exports, run `node scripts/export-wetrack-brand.mjs` from the project root with Node.js, librsvg and ImageMagick installed.

This kit is a proposed reusable asset package. It does not modify the existing app logo, page metadata, PWA manifest, or browser favicon. No trademark clearance or device-specific installation testing has been performed.
