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

The transcriptions are [joe](https://github.com/quaternionmedia/joe)'s. Start joe on the
same machine, with its library on and this page let in:

```sh
JOE_ALLOWED_ORIGINS=http://localhost:1234 uv run joe backend --allow library
```

In PowerShell, set it first with `$env:JOE_ALLOWED_ORIGINS = 'http://localhost:1234'`. Then
`npm run dev` here, and open http://localhost:1234/scores/. `LEO_JOE` says where joe is, when
that is not http://127.0.0.1:8000.

Everything else is done on the page. **Add** takes recordings, dropped or chosen, and their
scores in MusicXML or MIDI: a score goes with the recording named as it is. joe listens to
each, which takes about a minute, and the page shows it as it is done. A piece with no score
can be heard and read, but not marked. Each piece says how it is listened to -- who plays it,
and how much of it -- and can be listened to again, given another score, or removed.

Pieces added on another page, or by someone else, show up within a quarter of a minute.
However many there are, the list shows a hundred of each kind, the latest added first, and
finds any of them by its title or its player; a piece's bars are fetched as it is opened.

Only this machine is let through to joe, which asks no one who they are.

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
