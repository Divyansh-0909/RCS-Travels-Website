# RCS Allo

The site and captain app font: Allo 1.2.3 (Josh Puckett, SIL OFL 1.1,
https://allo.joshpuckett.me) instanced to match PP Mori, which it replaced.

| Setting | Value | Why |
|---|---|---|
| Roundness (ROND) | 0 | PP Mori has sharp terminals |
| Optical size (opsz) | 14 | Allo's text design; PP Mori is one static design |
| Glyph sets | defaults | double-storey a, plain l, closed 4 like PP Mori |
| Scale | 100% | widths then match PP Mori within ~1% |
| Weights | Light 300, Regular 382→400, SemiBold 560→600, Bold 700, Black 900 | Regular and SemiBold stems equal PP Mori's (0.083 / 0.118 em) |
| Obliques | outlines slanted 9° | Allo's own oblique angle (the variable font has no slant axis) |

Rebuild (needs `pip install fonttools brotli`):

```
python tools/fonts/build_rcs_allo.py path/to/Allo-1.2.3/fonts/variable/AlloVariable.ttf out/
```

Then copy `out/woff2/*` to `frontend/src/assets/fonts/` and `out/ttf/*` to
`driver-app/assets/fonts/`. The licence ships beside the fonts as `RCSAllo-OFL.txt`.
