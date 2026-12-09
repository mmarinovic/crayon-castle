# Pictures

Every coloring page lives in this folder, grouped into **packs**. A pack is a folder with a `pack.yml` and one SVG file per picture. You can add one picture to an existing pack, or a whole new pack in one pull request.

```
pictures/
  _template.svg          copy this to start a picture
  christmas/
    pack.yml             the pack's name, description and season
    snowman.svg
    xmas-tree.svg
  castles/
    pack.yml
    castle-gate.svg
```

## Add a picture

1. Copy `_template.svg` into a pack folder with a new name made of lowercase words and dashes, like `christmas/happy-snowman.svg`. The name must be unique across all packs.
2. Draw the picture inside the `<g>`: by hand, in Inkscape, Figma or Illustrator, or with an AI assistant pointed at [`AGENTS.md`](../AGENTS.md).
3. Fill in the `<title>` and `<metadata>`, run `bun run dev`, and search for your picture to try it.

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
  <title>Happy Snail</title>
  <metadata>
    level: simple
    tags: [snail, shell, leaf]
    author: your-github-name
  </metadata>
  <g fill="#fff" stroke="#000" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round">
    …your shapes…
  </g>
</svg>
```

| Field     | Required | What it is                                                                                      |
| --------- | -------- | ----------------------------------------------------------------------------------------------- |
| `<title>` | yes      | The name children see, like `Happy Snail`                                                       |
| `level`   | no       | `simple` (default) for little kids, or `detailed` for older kids. Detailed pictures get a badge |
| `tags`    | no       | Extra search words, like `[snail, shell, leaf]`                                                 |
| `author`  | no       | Your GitHub name, so we can thank you                                                           |
| `added`   | no       | The day it was added, like `"2026-12-09"`. The newest pictures come first in their pack         |

The folder decides the pack, so there's no category to fill in.

### Pictures to finish

A picture can leave a part for the child to draw with the pen, such as a butterfly's second wing or a house's roof. Add a `finish:` line to the metadata with a short instruction, like `finish: Draw the butterfly's other wing`. To show the missing part as a dotted line to trace, draw it inside `<g id="guide">…</g>` after the main group. The guide is shown dotted and doesn't stop the fill, so the child's own lines close the shapes. Leave the guide out for pages where older children invent the missing part themselves. See the `finish/` pack for examples.

## Add a pack

Create a folder named with lowercase words and dashes, like `summer` or `farm-friends`, add a `pack.yml`, and put the pictures next to it:

```yaml
name: Summer Fun
description: Beaches, ice cream and sandcastles
author: your-github-name
order: 50
words: [summer, beach, holiday, sea]
season:
  from: "06-01"
  to: "08-31"
```

| Field         | Required | What it is                                                                                                        |
| ------------- | -------- | ----------------------------------------------------------------------------------------------------------------- |
| `name`        | yes      | What children see on the pack's chip                                                                              |
| `description` | no       | One line about the pack                                                                                           |
| `author`      | no       | Who made it                                                                                                       |
| `order`       | no       | Lower numbers come first                                                                                          |
| `words`       | no       | Search words, so "beach" finds every picture in the pack                                                          |
| `cover`       | no       | Id of the picture used as the pack's icon on the home screen. Defaults to the first picture                       |
| `season`      | no       | Month-day range. During it, the pack moves to the front with a red dot (`12-01` to `01-06` works across New Year) |

A pack folder can also have an `examples/` folder with a colored PNG per picture, `examples/<id>.png`, which the app shows when a child taps Inspire me. Pictures without one simply have no example. The PNG is 400 × 400 and colored between the picture's own lines. Then run `bun run examples` (it needs `cwebp`, for example `brew install webp`): it repaints the example at 2048 × 2048 with the picture's sharp lines and the PNG's colors, as `examples/<id>.webp`, which games show full screen. Commit both files.

A pack folder with no pictures yet is skipped, so you can start a pack before every picture is ready.

Not sure where a picture belongs? Put it in [`community/`](community), the pack for single pictures shared by anyone. Mixing `simple` and `detailed` pictures in a pack is encouraged, so it works for every age.

## Drawing rules

The app fills whole areas when a child taps, so the drawing has to be a clean coloring page:

- **Size:** `viewBox="0 0 400 400"`.
- **Colors:** black lines, with white or no fill. Solid black is fine for small details like eyes. Other colors are rejected.
- **Closed shapes:** every area a child should color must be fully enclosed, or the color leaks into the next area.
- **Finger-sized areas:** every area at least about 20 units across, and lines at least 12 units apart, so a small finger can hit it on a phone. Fewer, bigger shapes beat lots of tiny details.
- **Not too busy:** simple pictures have about 10 to 25 areas, detailed ones about 25 to 45.
- **Back to front:** later shapes cover earlier ones. White fills hide the lines underneath, so draw the background first, then bodies, then faces.
- **Open lines:** for a line that shouldn't be filled (whiskers, a smile), add `fill="none"`.
- **Stripes and panels:** to split a shape with lines, put the lines in a `<clipPath>` (with an id unique in the file), then draw the shape's outline again on top with `fill="none"`.
- **Self-contained:** no images, fonts, text, scripts, `<style>` blocks or links to other files.
- **No trademarks:** only generic subjects and public-domain symbols.

## Checks

`bun run pictures` validates every pack and picture and explains what to fix, for example:

```
pictures/garden/happy-snail.svg: add a <title> with the picture's name, for example <title>Happy Snail</title>
```

It also renders every picture the way the app does and warns about pictures with areas too small for a finger (under 20 × 20), with how many of them there are. Redraw such a picture with fewer, bigger areas.

`bun run check:fill` then colors every area of every picture with the app's own fill code and fails if one can't be filled.

Both checks run on every pull request.
