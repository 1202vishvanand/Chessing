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

## Accounts (Supabase)

Without setup the app runs as before and saves progress in this browser. To turn on sign-up, login and per-user progress:

1. Create a free project at supabase.com.
2. SQL editor: paste `supabase/schema.sql` (in the GitHub repo) and run it. It creates `profiles` and `user_puzzle_history` with Row Level Security.
3. Project settings, API: copy the **Project URL** and the **anon public** key into `config.js`. Never put the `service_role` key anywhere in this site.
4. Authentication, URL configuration: set the Site URL to your site address (for GitHub Pages, `https://<user>.github.io/Chessing/`).
5. Optional: Authentication, Providers, Google, then set `GOOGLE_LOGIN:true` in `config.js`.
6. Email sign-ups need the confirmation link by default. For quick testing, switch off "Confirm email" under Authentication, Providers, Email.

Once the URL is set, visitors who are not signed in only see the login page.

### Lesson locking

Lessons open one at a time. Lesson N+1 unlocks when lesson N is complete (four different puzzles solved without Show answer), and a lesson of the next level also needs the previous level's game won. With accounts on, completion is stored in `lesson_progress`. The database only accepts a completion row when the previous lesson is already complete and the user has four passed puzzles in `user_puzzle_history` for that lesson. Rows cannot be updated or deleted from the browser. After changing the puzzle list, regenerate the catalogue with `node tools/gen_puzzles_sql.js` and re-run `supabase/schema.sql`.

### Difficulty

Level n plays at about 1000 + 100n, so level 1 is about 1100 and level 10 about 2000 (Stockfish's own scale, not Lichess's). Levels 3 to 10 use Stockfish's Elo limiter (1320 to 2000). Levels 1 and 2 are below its minimum, so they pick randomly among sound-looking moves; their strength was measured against the 1320 setting (about 0.22 and 0.28 score), so treat it as approximate. Puzzle ratings run from 1100 (lesson 1) to 2000 (lesson 20); each lesson has its own band, so they climb without overlapping. The `puzzles` table enforces `rating between 1100 and 2000`, and `puzzles_for_lesson(l)` returns a lesson's puzzles in that band, easiest first.
