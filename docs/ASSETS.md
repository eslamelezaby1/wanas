# Replacing the art

Right now all characters are drawn by code in `src/renderer/sprites.ts`. This keeps every pose consistent and lets the avatar take any color, and it's a good base for a pixel artist to improve on.

## Sizes and anchor points

| Sprite | Size in art pixels | Anchor |
|---|---|---|
| Uncle Abdo | 30 x 44 | feet at the bottom, body center at x = 13.5 |
| Person (you and teammates) | 24 x 40 | feet at the bottom, centered |
| Tea cart | 56 x 40 | bottom left |

On screen each art pixel is drawn as 2 to 5 real pixels, depending on the size setting.

## Poses the code asks for

- Uncle Abdo: `leg` 0, 1 or 2 (standing, two walking steps), `arm` down, wave1, wave2, carry, pour or stir, `eyes` open, closed or wide, `mouth` smile or open, and whether he holds a glass.
- Person: `leg` 0, 1 or 2, `arm` down, hold, drink, up or wave, the same eyes and mouth, and whether they hold a glass.

## Using hand-drawn sprites

1. Draw each pose in Aseprite at the sizes above, on a transparent background, facing right.
2. Export a sprite sheet as PNG plus JSON (File, Export Sprite Sheet, with "JSON Data" ticked), and name each frame after its pose, for example `sayed_walk1_carry`.
3. Put the files in `src/assets/sprites/`.
4. In `overlay.ts`, the `spriteOf()` function picks a sprite for the current pose. Make it look up the frame in the sheet first and fall back to the code-drawn sprite when a frame is missing. Hit testing already uses each sprite's own transparency, so clicks keep working with new art.

For the avatar, the easiest route is to keep the code-drawn body so colors stay customizable, and replace only Uncle Abdo and the cart with hand-drawn art.

## Icons

`npm run icons` regenerates the tray icons and `build/icon.png` from `tools/make_icons.py`.
