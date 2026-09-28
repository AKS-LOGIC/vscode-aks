# SurfingKeys hint chips — sizing & placement

## Placement: corner straddle (modern look)

The chip is quartered by its two midlines like a rectangle. The chip is
positioned with its **center exactly on the target box's bottom-right corner
vertex** (`chipOrigin` returns `(rect.right, rect.bottom)`; the overlay
translates by `translate(-50%, -50%)`):

```
+-----------------+
|            +----+----+
|            | in |out |
+-----------------+----+
              |out |out|
              +----+----+
```

Exactly **one of the four quarters** (the one facing the box) tucks into the
box's bottom-right corner; the **other three quarters hang outside** the box.
The label therefore never covers the control's interior — only a corner nip.

## Sizing: proportional down, hard-capped up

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
