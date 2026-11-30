# Architecture

```
src/
  main/        Electron main process (Node)
    main.ts      windows, tray, IPC, idle detection, wiring
    lan.ts       finding teammates (mDNS) and talking to them (WebSocket)
    store.ts     settings and known teammates in one JSON file
  preload/
    preload.ts   the small, fixed API the pages are allowed to call
  renderer/    the see-through overlay (browser code)
    overlay.ts   characters, movement, the tea sequence, menus, mouse handling
    sprites.ts   procedural pixel art for Uncle Abdo, people, the cart
    sound.ts     sound effects made with Web Audio
  settings/    the settings and avatar window
  shared/      code used on both sides
    types.ts     settings, drinks, preset messages, events
    protocol.ts  signed network messages and their validation
    settings.ts  merging and cleaning settings
    dialogue.ts  Egyptian Arabic lines, no-repeat picking, cooldowns
```

## The overlay window

One frameless, transparent, always-on-top window covers the primary screen's work area (so it stays above the Dock or taskbar). It starts with `setIgnoreMouseEvents(true, { forward: true })`, which means every click passes through to the apps underneath while mouse moves are still reported. On each move the overlay checks, pixel by pixel, whether the pointer is over a character, a cart prop or an open menu, and only then asks the main process to start catching clicks. The window is not focusable, so it never steals the keyboard.

Drawing is plain Canvas 2D with smoothing turned off, so pixel art stays sharp. The loop runs at about 30 frames per second while something moves and drops to about 5 when everything is still, and it stops completely while the window is hidden.

## Characters

Sprites are built from simple shapes on a small pixel grid, then shaded from the top left and given a dark outline (`sprites.ts`). Each pose (legs, arm position, eyes, mouth, holding a glass) is drawn once and cached. Because the avatar is drawn from colors and options rather than fixed images, any combination from the settings window works and travels to teammates as a few small values.

Behavior is a set of small async scripts. The tea sequence in `serve()` is literally: walk to the cart, stir, pour, carry, hand over, then the avatar sips a few times. Drinks that arrive while Uncle Abdo is busy wait in a queue.

## Team over the local network

Each copy runs a WebSocket listener on a random port and announces itself with mDNS (Bonjour) as `_ammsayed._tcp`, with its random id and a tag derived from the team code. Copies only connect to services with the same tag. The tag is a hash, so the team code itself is never broadcast. The team code is optional: with none, a copy uses a shared built-in code (`OPEN_NETWORK_CODE` in `src/shared/protocol.ts`), so everyone on the network without a code sees each other, while anyone with a private code is in a separate group.

Every message is signed with an HMAC key derived from the (effective) team code and is checked for: valid signature, correct recipient, a timestamp within 5 minutes, a nonce not seen before, a size under 4 KB, and a known type with valid fields. Messages can only carry a drink from the fixed list or the index of a preset message, never free text, and names are cleaned before display. Peers exchange a `hello` every 30 seconds and are marked offline after about 95 seconds of silence or when the connection closes.

## Security

Context isolation and the sandbox are on, Node integration is off, navigation and new windows are blocked, both pages have a strict Content Security Policy, and every IPC call checks which window sent it and validates its arguments. The app reads only the system idle time (for the dozing feature) and nothing else about what the user is doing.

## Not done yet

- Characters live on the primary display only.
- Hiding during fullscreen apps is not implemented (on a Mac the overlay already stays off fullscreen spaces).
- Random events like the cat or spilled tea, the backgammon idle, tipping, and recorded voice lines are not in this version.
