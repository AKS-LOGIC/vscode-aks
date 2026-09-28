# SurfingKeys hint chips — sizing & placement

## Placement: bottom-left corner straddle (universal)

The chip is quartered by its two midlines like a rectangle. The chip is
positioned with its **center exactly on the target box's bottom-left corner
vertex** (`chipOrigin` returns `(rect.left, rect.top)`; the overlay translates
by `translate(-50%, -50%)`):

```
  +----+----+
  |out |out |
  +----+----+
  | out| in |+-----------------+
  +----+----+|                 |
             |                 |
             +-----------------+
```

Exactly **one of the four quarters** (the one facing the box) tucks into the
box's bottom-left corner; the **other three quarters hang outside** the box.

Top-left is deliberate: box containers are often drawn wider/taller than their
content, so text can end well before the bottom-right edge does. Anchoring at
top-left labels where the content actually starts.

## Sizing: proportional down, hard-capped up

## Keys — merged vim + SurfingKeys set

One command mode drives both key families, so the editor is fully
keyboard-only:

**SurfingKeys layer** (always available):
- `f` opens hints; type a label to click/focus any control
- `Esc` **deactivates the active text field** (blurs it, parks focus on the
  workbench sink) so the next `f` reaches hints; clicking a text field
  re-enters insert mode automatically
- `J`/`K` previous/next editor (outside the editor), `?` help, `/` find

**Vim layer** (command mode, targets the active editor):
- motions `h j k l w W e E b B ge 0 ^ $ | gg G H M L { } %`
- char-find `t T ; ,` and inside operators: `df`/`cf`/`yf` (standalone `f`
  belongs to hints — the SurfingKeys identity wins on that collision)
- operators `d c y` + motion/text object, `dd cc yy`, `> <` indents
- text objects `iw aw iW aW i" a" i' a' i( a( i[ a[ i{ a{ i< a<`
- edits `x X r J s S C D p P u Ctrl-r ~`
- insert entries `i a I A o O`, visual `v V` with operators
- counts everywhere, marks `m{a-z}` / `'{a-z}` / `` `{a-z} ``, macros
  `q{a-z}` record / `@{a-z}` replay, `n`/`N` find next/prev

The plugin is `browser/` (this directory); `plugins/vscodevim.vim` in the
repo root is the vendored VSCodeVim source kept as the reference
implementation the vim layer is modeled on.

`chipFontSize(rect)` in `browser/hints.ts`:

```
font = clamp(5, round(min(boxW, boxH) * 0.45), 13)
```

| box (min side) | chip font | effect |
|---|---|---|
| 12 px | 5 px (floor) | very small chip on small buttons |
| 22 px | 10 px | proportional |
| 29 px+ | 13 px (cap) | **never grows further** as the box grows |

Properties:

1. **At least 80% of the box stays visible.** Only a quarter of the chip is
   inside the box, so the covered area is `chipW * chipH / 4`. With the
   0.45-of-min-side font this stays well under 20% of the box area at every
   size (typically 4–12%), so the success criterion "80% of the original box
   visible" holds.
2. **Small box -> small chip.** Linear in the smaller side, so a tiny button
   gets a genuinely tiny label.
3. **No growth past the cap.** `CHIP_FONT_MAX = 13px` (and `CHIP_FONT_MIN = 5px`)
   are absolute; the chip keeps the same size once the box is large.
4. Padding scales with the font (`0 1px` below 8px, else `0 2px`) and line
   height is 1.1, so the chip stays compact on small controls.

Constants live in `browser/hints.ts` (`CHIP_FONT_MIN`, `CHIP_FONT_MAX`,
`chipFontSize`, `chipOrigin`).
