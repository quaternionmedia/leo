# Leo

Named after the conductor Leonard Bernstein, Leo is a group sheet music app, designed by musicians, and used by musicians.

## Demo

Try the live demo! [quaternionmedia.github.io/leo](https://quaternionmedia.github.io/leo/)

## Develop

### Install

Clone this repo:

```
git clone https://github.com/quaternionmedia/leo.git
```

`cd` into directory

```sh
cd leo
```

Install the requirements

```sh
npm i
```

### dev

To run the development server:

```sh
npm run dev
```

... or simply:

```sh
vite
```

Site will be available at: http://localhost:8000

### production

Build the production site with:

```sh
npm run build
```

## Scores

The page at `/scores/` puts a recording beside a transcription of it, to hear and to
read: the two sounds swap in mid-bar, and their sheet music turns as they play.

It shows a folder of music, named by `LEO_COMPARE` when Leo is started. One that
[joe](https://github.com/quaternionmedia/joe) made, with its `python -m evaluation.show`:

```sh
LEO_COMPARE=../joe/Data/Baseline npm run dev
```

then http://localhost:1234/scores/. In PowerShell, set it first with
`$env:LEO_COMPARE = '../joe/Data/Baseline'`.

`x` swaps the two sounds, the space bar plays and stops, and the arrow keys turn the page.

[Verovio](https://www.verovio.org/) (LGPL-3.0) engraves the sheet music, in the browser.

### IMSLP

The same page searches [IMSLP](https://imslp.org) for a work, and tells which editions of
it there are. IMSLP closes its downloads to programs, so Leo downloads none: it opens the
work there, and keeps the PDF you download on a shelf in your browser. A score on the shelf
can be read in place of the engraved one, beside the transcription.

IMSLP lets no other site's page ask it anything, so Leo's own server passes the search on.
The live demo has no such server, and has a link to search IMSLP itself.

## Come Join!

Join the fun and conversation @ our Discord: https://discord.gg/FycdT36
