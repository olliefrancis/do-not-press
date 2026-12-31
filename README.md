# Do Not Press

The Daily Bulletin Online, 14 April 1998. Please do not press the button.

- `site/index.html` is the finished page. Netlify publishes this folder on every push to `main`.
- `src/` holds the parts it is built from. After editing them, run `cd src && python3 build.py`.
  - `base.html` original page and dialogs, `pagemut.js` page snapshots, `sound.js` / `tapsnd.js` sound
  - `world.js` 3D world: fire, space, Earth, town, house, study. `space.js` is a working copy of its fire and space section.
  - `main.js` story lines and timings, `main2.js` the main sequence and landing

Add `#from=60` to the address before pressing the button to start 60 seconds in.

Earth imagery: NASA Blue Marble, city lights and topography. Libraries: three.js r128 and html2canvas 1.4.1, from cdnjs.
