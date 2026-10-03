# aks-navigation — vim + SurfingKeys for VS Code

One workbench module (the "aks-navigation" plugin) merging **stock-vim editing
bindings** with **SurfingKeys-style hints**. Real vim bindings take priority on
every key; no vimscript, no macros, no dot-repeat, no ex command line.

## Hint / non-vim layer

| Key | Action |
|---|---|
| `q` `q` (double-tap) | **hint labels** — type a label to click/focus any on-screen control |
| `F1` | aks-navigation help |
| `Esc` (while typing) | leave the text field, back to command mode |
| `:` | VS Code Command Palette (the shipped equivalent of vim's `:`) |

`q` is safe as a chord because macros are out of scope (vim's `q{reg}` record
is not implemented). `f`/`F` stay pure vim find-char.

## Vim layer (stock defaults)

Motions `h j k l`, `0 ^ $ |`, `w e b W E B ge`, `gg G {n}%`, `f F t T ; ,`,
`%`, `{ } ( )`, `H M L`, `+ - _` — operators `d c y > < ~` with motion/text
object and counts (`2d3w`, `3dd`), forced `dvj`/`dVj` — edits `x X s S C D J
r R p P u Ctrl-R ~` — insert `i a I A o O`, `Ctrl-W/U/H` — visual `v V`, `o`,
`gv` — text objects `iw aw iW aW ip ap is as`, `i( a( i[ a[ i{ a{ i< a<`,
`i" a" i' a'` — folds `zc zo za zC zO zA zM zR zj zk zf zd zE zz zt zb` —
search `/ ? n N` — registers `"a-z`, marks `m{a-z}` / `'{a-z}` / `` `{a-z} ``.

## Vim keys bound to shipped VS Code equivalents

| Vim | VS Code command |
|---|---|
| `gd` / `gD` / `K` | Go to Definition / Declaration / Hover |
| `Ctrl-]` / `Ctrl-T` | Go to Definition / Navigate back (tag-stack) |
| `gf` / `g]` | Quick Open / Go to Symbol |
| `Ctrl-O` / `Ctrl-I` | jumplist back / forward |
| `Ctrl-W s v h j k l c o` | editor group split / focus / close |
| `:` | Command Palette |

Only self-contained logic (no native command exists): modal state machine,
text objects, operator+motion+count composition, char-find, registers, marks,
`R`/`r`, `Ctrl-A/X`, vim `p`/`P` put semantics. All over public editor APIs
(text model edits + selections), like VSCodeVim.

## Hints rendering

Chips straddle the target's **bottom-left** corner (one quarter in, three out),
font size = 45% of the smaller box side capped at 13px so at least 80% of the
control stays visible. Only **on-screen** elements get chips (viewport +
overflow-clip aware), and chips re-render live when panels are resized,
removed, added or scrolled (`browser/layoutWatch.ts`).

## Build

`npm run gulp vscode-linux-x64` → package via `packaging/arch/PKGBUILD`
(`pacman -U` / `pacman -R vscode-aks` to remove).

`reference-extensions/vscodevim.vim` = vendored VSCodeVim source kept as
reference only — aks-navigation is a single core plugin, not an extension.

> Note: because it needs direct DOM access (hint chips over arbitrary workbench
> controls and `document.activeElement` focus detection), aks-navigation is a
> **core workbench contribution**, not a sandboxed extension. It therefore lives
> in `src/vs/workbench/contrib/aks-navigation`, not in `extensions/`.
