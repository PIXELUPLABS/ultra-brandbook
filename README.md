# Ultra.sh brand book, 3D

An interactive 3D version of the printed Ultra.sh brand book, with seven studio sets and a video maker.
Plain static files: no build step and no dependencies to install.

## Run it locally

    npx serve .

Open it through a server, not by double-clicking `index.html`.

## What is where

| Path | What it holds |
| --- | --- |
| `p/` | Page images: `front`, `01` to `60`, `back`, `spine`, and `sheet` (thumbnails) |
| `p/m/` | Half-size copies, shown while pages turn |
| `js/book.js` | The book: pages, turning, page names |
| `js/sets.js` | Studio sets |
| `js/film.js` | Camera moves, video formats, encoder |
| `js/card.js` | Pixelup Labs end card |
| `js/app.js` | Interface and video maker |

## Update a page

Replace the image in `p/` (1600 x 1131) and `p/m/` (800 x 566) under the same name, then push to `main`. GitHub Pages publishes it at https://pixeluplabs.github.io/ultra-brandbook/ in a minute or two.

Uses three.js, mp4-muxer and webm-muxer (MIT), and the Geist and Archivo fonts (SIL OFL).
