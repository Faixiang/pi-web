# The Windows 98 theme, and how it is put together

How the skin works, so it can be extended without guessing.

> For *which tool to use*, see [toolbox.md](./agents/toolbox.md).
> For *what is where*, see [pi-web-structure.md](./pi-web-structure.md).

---

## 1. The shape of it

Two axes, and they do not touch each other.

```
Structure (the body)                 Palette (the colours)
────────────────────────────         ─────────────────────────────
app/win98-structure.css              app/win98.css
  · the four-layer bevel                · win98: the grey and the blue
  · square corners, no radii            · light, dark, mist, lilac, sand, rose
  · the tree view                       · pine, dusk, ember, slate
  · the Explorer's icon grid            · contrast-light, contrast-dark
  · the group box, the window           · zenburn
  · the Win98 pictures
        ↓                                     ↓
  read by [data-skin="win98"]            read by [data-theme="…"]
```

**The structure is the build's body, not a decoration on top of one.**
`data-skin="win98"` is always on `<html>`, so whichever palette is
chosen, the build looks like Windows 98: bevelled square controls, the
tree as a tree view, the file tree as Explorer's large icons, the toolbar
pictures. Changing the palette changes the colours and nothing else.

That is the difference between a theme and a skin. Before, the structure
lived inside the `win98` palette's rules, so choosing "high contrast"
took the whole construction with it and the app went back to its modern
shape.

**The structure reads the app's own colour variables** (`--bg`,
`--accent`, `--border`), so it reads on any palette. The bevel's bright
edge is a light mix of the surface and the white; its dark edge is the
border colour. Nothing in the structure names a colour that only works on
98's grey — except in the `color-mix` that derives one.

### The files

| File | Holds |
| --- | --- |
| `app/win98-structure.css` | The construction. Selected by `[data-skin="win98"]`, which is always on. |
| `app/win98.css` | One palette: the grey and the blue. Selected by `[data-theme="win98"]`. |
| `public/icons/win98/**` | The pictures 98 shipped. |

`win98-structure.css` is imported after `globals.css`, so it can
override the modern app's own construction. `app/globals.css` is
**unchanged from the upstream** — the structure does not need a word in
it.

**Nothing in `components/` or `hooks/` knows either exists.** Both are
read off attributes on `<html>`.

---

## 2. The palette

| Token | Value | Why |
| --- | --- | --- |
| `--bg`, `--bg-panel` | `#b0b0b0` | 98's desktop grey, one step deeper than 98's `#c0c0c0` |
| `--bg-hover`, `--bg-selected` | `#a0a0a0` | The hover and selection grounds |
| `--border` | `#6f6f6f` | 98's frame grey |
| `--text` | `#000000` | 9.68:1 on the grey — plain black, as 98 had it |
| `--accent` | `#0000d0` | Brighter than 98's `#000080`, so an accent label is legible on the grey (5.07:1) and carries white text (10.99:1) |
| `--user-bg`, `--assistant-bg`, `--tool-bg` | `#ffffff` | 98's field white |
| `--danger` | `#800000` | 98's `#a80000` darkened one step |
| `--warning` | `#5c4400` | 98's `#7a5c00` darkened one step |
| `--success` | `#005000` | 98's `#006000` darkened one step |

**Why the status colours are darkened.** Windows 98's own red reaches only
4.33:1 on 98's own grey panel. The upstream's
`app/status-color-contrast.test.mjs` requires 4.5:1 on every surface,
including under a diff tint, so every status colour was stepped down
until it passed. The theme's greys are a step deeper than 98's, which
makes the same arithmetic necessary.

---

## 3. The bevel

Windows 98 drew every raised and sunken surface with the same four
stacked inset shadows: two layers of bevel, the outer edge in the
strongest contrast and the inner edge in the weaker one.

```css
/* raised */
box-shadow:
  inset -1px -1px #0a0a0a,   /* outer dark, bottom-right */
  inset  1px  1px #ffffff,   /* outer light, top-left   */
  inset -2px -2px #808080,   /* inner dark, bottom-right */
  inset  2px  2px #dfdfdf;   /* inner light, top-left   */

/* sunken: the same four, with the light and dark swapped */
box-shadow:
  inset -1px -1px #ffffff,
  inset  1px  1px #808080,
  inset -2px -2px #dfdfdf,
  inset  2px  2px #0a0a0a;
```

No gradients, no images: the depth is drawn from a small colour ramp, so
it stays crisp at any zoom.

---

## 4. The icons

Two sets, in two directories:

| Directory | For | Size | Source |
| --- | --- | --- | --- |
| `public/icons/win98/` | File types (typescript, python, folder…) | 32×32 | The `.ico`'s large-icon frame |
| `public/icons/win98/ui/` | The toolbar's actions | 16×16 | The `.ico`'s small-icon frame |

Both are built by `scripts/build-win98-icons.mjs` from the upstream icon
archive. The tables are `FILE_ICONS` and `UI_ICONS`.

### How an icon is swapped

The stroke icon the app has always used and the Win98 picture live in the
**same `<svg>`**: the picture is an `<image>` child. The theme hides the
strokes and shows the picture.

```tsx
<svg width={13} height={13} viewBox="0 0 24 24" …>
  <path d="…" />                          {/* the stroke drawing */}
  <image className="icon-win98" href="/icons/win98/ui/plus.png" … />
</svg>
```

```css
html[data-theme="win98"] svg:has(.icon-win98) > path { stroke: transparent; fill: transparent; }
html[data-theme="win98"] .icon-win98 { display: inline; }
```

**This shape is not a preference.** The app's tests assert on rendered
HTML, and an element's attributes, their order, its class string or the
tree around it all break those assertions. Putting the picture inside the
same `<svg>` is what keeps them passing — three assertions had to change,
and nothing else. See [toolbox.md](./agents/toolbox.md) §2 for the three
ways that do not work.

### File icons

`components/FileIcons.tsx` passes the picture as a CSS variable:

```tsx
"--file-icon-url": `url(/icons/win98/${name}.png)`,
```

and the theme uses it instead of the masked Catppuccin icon:

```css
html[data-theme="win98"] .catppuccin-file-icon {
  background: center / contain no-repeat var(--file-icon-url);
  mask: none;
}
```

The Catppuccin icons are masked to a single tone, which is what keeps them
restrained. The Win98 ones are colored pictures, so they are drawn as
pictures instead.

---

## 5. What the theme changes

| The thing | What 98 did |
| --- | --- |
| Every control | The four-layer bevel; square corners |
| The tree | A white tree view with the small boxes that open and close a branch |
| The file tree | Explorer's large-icon view: a grid of 32px icons with the name under each |
| The settings dialog | A window: a bevelled frame, a navy→`#1084d0` gradient title bar, a square X |
| Its sections | Group boxes: a hairline frame with the section's name breaking the top edge |
| The menus | Grey panels that highlight in the tree's blue |
| The status row | A strip of sunken wells, each holding one fact |
| The scrollbar | A two-pixel dithered trough and a raised thumb |
| The running spinner | A row of blue blocks marching across the bar |
| The user's turn | A white well — the closest 98 came to a speech bubble |
| The font | Tahoma, or MS Sans Serif |
| The tree's rows | 20 pixels, with 14-pixel buttons (98's were 18 and 16) |
| The chat's text | 11 pixels on a 13-pixel line (98's 8 points, single spaced) |
| A drop-down | A sunken box with a triangle on its right, drawn over the browser's own |
| A disclosure | A triangle that turns when it opens |
| The model error's banner | A square sunken panel, its colours from the theme's tokens |

### The three that CSS could not reach

Three of the things above were not in the stylesheet, and had to be
moved into it:

- **The tree's row height** was computed in JavaScript
  (`lib/session-tree.ts` holds the numbers, and the tree positions its
  rows from them). The upstream's own test reads `--row-height` out of
  `app/globals.css` and holds it against the numbers in JS — they are one
  contract. Both moved together, and the tests that wrote the old heights
  out now read them from `ROW_SIZES` instead.
- **The chat's type** was already a variable (`--chat-content-font-size`),
  so the construction sets it and the markup is untouched.
- **The error banner's colours** were hard-coded, so a palette that
  darkened `--danger` for its contrast did not darken the banner with it.
  It takes the tokens now.

---

## 6. Adding to it

### A new colour

1. Add it to the palette block in `app/win98.css`.
2. Check it: `node --experimental-strip-types --test app/status-color-contrast.test.mjs`.
3. If it is a status colour, check it against the panel ground and the
   diff tints, not against white.

### A new icon

1. Find the Windows 98 icon that stands for the action. The archive is
   `vendor/win95-winxp_icons`; the names are in `icons/w98_*.ico`.
2. Look at the candidates before choosing — the names mislead. Make a
   contact sheet: a small HTML page showing each at its real size and
   four times larger, then screenshot it.
3. Add the mapping to `UI_ICONS` (or `FILE_ICONS`) in
   `scripts/build-win98-icons.mjs`.
4. `npm run build:icons`.
5. Pass the name to the icon: `<SidebarIcon win98="your-name" …>`.

### A new themed element

1. Find its class in the DOM (a browser check will show it).
2. Add a rule under `html[data-theme="win98"]`, in the file that already
   holds the theme's rules for that area.
3. **Do not edit `app/globals.css` or `app/settings.css`.** They are the
   upstream's churn hotspots; the skin lives in `app/win98.css` so that a
   rebase stays cheap.
4. If the element is rendered with an inline style, CSS cannot outrank it
   without `!important` — and the cleanest fix is to change the component
   to use a token.

---

## 7. Where the upstream's rules end

The skin touches five upstream files, and each one by a line or two:

| File | What |
| --- | --- |
| `lib/theme.ts` | `THEME_OPTIONS` gains an entry; `DEFAULT_THEME`; the init script |
| `hooks/useTheme.ts` | What a browser with no preference gets |
| `app/layout.tsx` | One import |
| `lib/i18n/messages/*.ts` | One line each: the theme's name |
| `components/FileIcons.tsx` | One CSS variable |

And four files of this fork's own:

| File | What |
| --- | --- |
| `app/win98.css` | The theme |
| `public/icons/win98/**` | The pictures |
| `scripts/build-win98-icons.mjs` | How they are built |
| `docs/agents/toolbox.md` | How to change them without breaking things |

**That is the whole design.** The theme is a stylesheet and a set of
pictures; the app's code barely knows it is there. A rebase is therefore
cheap, which is what makes this build maintainable.
