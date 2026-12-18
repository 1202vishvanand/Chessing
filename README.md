# Chessing

A personal chess tutor that runs entirely in the browser: 20 interactive lessons, ten Stockfish
opponents rated about 1000 to 2800 (you must pass a level's lessons, then beat its game),
mistake drills, spaced review and a move-by-move game review with arrows and a coach character.

No account, no server and no Stockfish API are needed. Stockfish 19 (lite, neural net) is included
as a 1.8 MB WebAssembly file and runs on the player's own device.

## Run it on your computer

    python3 start.py          # opens http://localhost:8000
    python3 start.py 9000     # use another port

Any static server works too: `python3 -m http.server`, `npx serve`, nginx, Apache.
It must be opened through http://localhost or https://. Opening index.html straight from the
folder (file://) does not work, because browsers block web workers and WebAssembly there.

## Put it on the web

Upload the whole folder to any static host: Netlify (drag and drop), Cloudflare Pages,
GitHub Pages, Vercel, or your own server. Use https. Serve `.wasm` files as `application/wasm`
(most hosts do this already).

## Install it as an app

Chessing is a Progressive Web App. Open it over https (or localhost) and then:
- Chrome / Edge (desktop and Android): use the install icon in the address bar, or menu, Install app.
- iPhone / iPad (Safari): Share, then Add to Home Screen.
After the first visit it also works offline.
To get app-store builds, wrap the hosted site with PWABuilder or Capacitor.

## Where progress is saved

In the browser's local storage on that device, under that web address. There are no accounts and no
sync. Clearing site data, or opening the site from a different address, starts fresh.
The online AI coach is not part of this version.

## Customise

- Lessons and questions: `lessons.js`
- Opponent levels and ratings: `LEVELS` and `rating()` in `app.js`
- Colours: the tokens at the top of the `<style>` in `index.html` (light and dark)
- Name and icons: `index.html`, `manifest.webmanifest`, `icons/`
- After editing files, change `VERSION` in `sw.js` so installed copies refresh.

## Ratings

Levels 3 to 10 use Stockfish's own strength limiter. Stockfish cannot play below about 1320, so
levels 1 and 2 pick randomly among reasonable moves; their windows were tuned by playing them against
Stockfish's 1320 setting. The numbers are approximate and on Stockfish's scale, not Lichess's.

## Licences

Stockfish is GPL-3.0 (`LICENSE-stockfish-GPL3.txt`). If you publish this site, the GPL applies to the
Stockfish files you distribute: keep the licence and make the source available. Stockfish source:
https://github.com/official-stockfish/Stockfish and the npm package `stockfish`.
chess.js is BSD-2-Clause. The Fredoka and Nunito fonts are under the SIL Open Font License.
The rest of the code is yours to use as you like.
