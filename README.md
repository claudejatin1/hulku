# Kharvold: The Buried King

A 3D open-world destruction game for phones and desktop browsers. You are Kharvold, the Buried King, who held up the mountain above his people until he turned to stone. Port Calder was built from its rock, and he has come to take it back.

`index.html` is the whole game in one file: open it in a browser and press PLAY. It loads nothing from the network. `icon.png` and `manifest.webmanifest` are only used when the game is added to a phone's home screen.

| Action | Desktop | Phone |
| --- | --- | --- |
| Move / look | WASD / mouse | left thumb / swipe the right side |
| Punch | left click | PUNCH |
| Ground smash, or meteor landing in mid-air | right click or Q | SMASH |
| Leap (hold to go higher, press again at a wall to kick off) | Space | JUMP |
| Grab, then throw | E | THROW |
| Run through things | Shift | RUN (tap on or off) |
| Roar | R | ROAR |
| Fullscreen / mute / pause | F / M / P | buttons at the top |

Fullscreen uses the browser's Fullscreen API. Safari on iPhone does not offer it to web pages, so there the game fills the visible page and shows how to tuck the bars away or add it to the home screen, where it runs without any bars.

## Changing the game

The hero's body is sculpted by `tools/sculpt.mjs`, which writes `src/3b-mesh.js`; run `npm run sculpt` after changing his shape.

The source is in `src/`; `index.html` is generated from it.

```
npm install
npm run build   # writes index.html
npm test        # plays the game in Chromium; set CHROME to your browser's path
```

Built with three.js and cannon-es (see `THIRD_PARTY_LICENSES.txt`). All sound and music is synthesised in `src/5-audio.js`.
