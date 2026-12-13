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

The site is then at http://localhost:1234/, and the Scores page at
http://localhost:1234/scores/. The server listens to the whole network, so other devices
can open the site too, at this machine's address; the Scores page reaches joe only from this
machine.

### production

Build the production site with:

```sh
npm run build
```

## Scores

The page at `/scores/` puts a recording beside a transcription of it, to hear and to
read: the two sounds swap in mid-bar, and their sheet music turns as they play. With the
recording's score, the transcription's notes are marked right or wrong against it.

The transcriptions are [joe](https://github.com/quaternionmedia/joe)'s, done by signal
processing alone: a `.mid` with a track for each section of the orchestra, its beats,
bars and key, and the same as sheet music. joe runs on the same machine as Leo's
development server, so the Scores page works there and not on the live demo. How well joe
hears each kind of music, and where it is weak, is in its
[docs/modules.md](https://github.com/quaternionmedia/joe/blob/main/docs/modules.md#transcribe).

### Transcribe your own recordings

Getting joe and Leo running takes a terminal, the window that commands are typed into:
PowerShell on Windows, Terminal on a Mac. Step 1 is done once, and steps 2 and 3 each
time you sit down to work; someone used to a terminal can do them for you. Everything
after that is done on the page, by hand.

1. **Get both.** joe needs Python 3.11 and [uv](https://docs.astral.sh/uv/), Leo needs
   Node.js 20.19 or later, and [Git](https://git-scm.com/) fetches the two. With those
   installed, in a folder of your own:

   ```powershell
   git clone https://github.com/quaternionmedia/joe.git
   git clone https://github.com/quaternionmedia/leo.git
   cd joe; uv sync; cd ..
   cd leo; npm i; cd ..
   ```

2. **Start joe**, in its folder:

   ```powershell
   $env:JOE_ALLOWED_ORIGINS = 'http://localhost:1234'
   uv run joe backend --allow library
   ```

   The first line tells joe which page may ask things of it, and the second starts it,
   with its library of recordings on. On a Mac or Linux the two are one line:

   ```sh
   JOE_ALLOWED_ORIGINS=http://localhost:1234 uv run joe backend --allow library
   ```

   joe then runs, at http://127.0.0.1:8000, until its terminal is closed.

3. **Start Leo**, in its folder, in a second terminal:

   ```powershell
   npm run dev
   ```

   Open http://localhost:1234/scores/ in your browser, at exactly that address. Leave
   both terminals open while you work: closing one stops its program.

4. **Add pieces.** On **Add**, drop recordings and their scores, or choose them.
   - A recording is `.wav`, `.mp3`, `.ogg`, `.oga` or `.flac`, up to a gigabyte. One of
     another kind, such as `.m4a`, is first saved as one of these.
   - A score is not needed. One that is given is MusicXML (`.mxl`, `.musicxml` or `.xml`)
     or MIDI (`.mid`), not a PDF. It goes with the recording whose file has the same name
     or, when only one recording has no score, with that one.
   - Each recording is a piece, titled from its file's name, which can be changed.
   - **Listen to** starts at the first minute; choose three, or all of it, up to half an
     hour, for more.
   - **Played by** starts at joe deciding each note's section. Say so for a piano or an
     organ, as joe has no section for a keyboard, and for a piece of one section alone.

   A recording joe already has can be used too, one recorded on joe's own page or put in
   its `Data/Audio/` folder: under **From joe's Library**, press **Take it** beside it,
   and it joins the list as a file you dropped does, to title and to give a score.

   Then press **Have joe listen**.

5. **Watch it listen.** joe listens to one piece at a time, in the order they came, and
   takes some twenty seconds for each minute of music. Each piece says whether it is
   waiting its turn or being listened to. The one open says what joe is doing, and draws
   the notes it has so far as a piano roll that fills in: grey as far as joe has heard,
   then all of them, coloured by who plays, on the bars joe counts, with a lighter line
   where it hears a phrase begin and the lightest at a passage. Point at a note to read
   it. The page shows the piece as soon as it is done.

   The first piece joe ever listens to waits a little longer, while joe downloads the
   instruments it plays its notes on: 135 MB, once, for which this computer must be
   online. A piece that could not be listened to says why on its page.

6. **Listen and read.** Play the recording or joe's transcription: `x` swaps the two in
   mid-bar, the space bar plays and stops, and the arrow keys turn the page. With a
   score, a note that joe and the score both have is black, and one that only one of
   them has is coloured. How right joe's notes are, of 100, is said beside the piece, and
   each bar's cell fills as joe's notes in it are right. Over the bars are the phrases
   joe hears, each over the bars it lasts and named as a conductor's score is lettered:
   a passage's first by its letter, `B`, and the rest by which they are, `B2`. Press one
   to hear from it. They are on joe's sheet too, and in its MIDI as markers. **.mid**
   takes joe's MIDI away.

7. **Say how it is.** **Passable**, **Nearly** or **Not yet**, and a note, are kept in
   this browser; **Copy all feedback** copies every piece's at once, to send to whoever
   works on joe.

8. **Change it.** A piece can be listened to again, played by someone else or for
   longer, given another score, or removed.

#### If something goes wrong

What went wrong is said on the page, in a sentence.

- **A piece says it could not be listened to.** Its page says why: a recording or a
  score that joe cannot read, or instruments it could not download. For the instruments,
  see that this computer is online, then press **Listen again**.
- **The page says joe is not answering.** joe is not running: start it, as in step 2. Or
  it is at another port than Leo was told, as below.
- **The page says joe takes no request from a page.** The page is open at an address
  joe was not told of. Open it at http://localhost:1234/scores/, by that name: to joe,
  `127.0.0.1:1234` is another address.
- **joe does not start, as another program has port 8000.** Start joe on another port,
  here 8010:

  ```powershell
  $env:JOE_ALLOWED_ORIGINS = 'http://localhost:1234'
  $env:JOE_ALLOW_LIBRARY = '1'
  uv run uvicorn api:app --port 8010
  ```

  and tell Leo which, in its terminal, before `npm run dev`:

  ```powershell
  $env:LEO_JOE = 'http://127.0.0.1:8010'
  ```

- **Leo says it took another port than 1234.** joe must be told of that one: start joe
  again with that address as its `JOE_ALLOWED_ORIGINS`, and open the page there.

On a Mac or Linux, put `NAME=value` before a command where these say
`$env:NAME = 'value'` on the line above it.

#### Good to know

- What joe makes of each piece is kept in joe's `Data/Pieces/`, a folder to each: the
  `.mid` as `joe.mid` and joe's sheet music as `joe.musicxml`.
- A piece asked for when joe stops is listened to when it starts again.
- joe's own page lists the pieces too, under its Library's recordings, and plays any it
  has listened to on its visualiser.
- However many pieces there are, the list shows a hundred of each kind, the latest added
  first, and finds any of them by its title or its player. Pieces added on another page,
  or by someone else, show up within a quarter of a minute.
- joe's setting `JOE_PIECES_AT_ONCE` lets it listen to more than one piece at a time.
- A recording made in the browser on joe's page, a `.webm`, is read by this browser and
  given to joe as a `.wav`.
- Other devices on your network can open Leo, but only this computer is let through to
  joe, which asks no one who they are.
- [Verovio](https://www.verovio.org/) (LGPL-3.0) engraves the sheet music, in the browser.

### IMSLP

The same page searches [IMSLP](https://imslp.org) for a work, and tells which editions of
it there are. IMSLP closes its downloads to programs, so Leo downloads none: it opens the
work there, and keeps the PDF you download on a shelf in your browser. A score on the shelf
can be read in place of the engraved one, beside the transcription.

IMSLP lets no other site's page ask it anything, so Leo's own server passes the search on.
The live demo has no such server, and has a link to search IMSLP itself.

## Come Join!

Join the fun and conversation @ our Discord: https://discord.gg/FycdT36
