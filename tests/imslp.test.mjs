import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import {
  asAsked,
  editionsIn,
  named,
  page,
  plain,
  search,
} from '../src/scores/imslp.mjs'

const really = globalThis.fetch
afterEach(() => {
  globalThis.fetch = really
})

/** IMSLP, having these works; what it is asked for is kept. */
function having(...titles) {
  const asked = []
  globalThis.fetch = async address => {
    asked.push(String(address))
    const words = new URL(address, 'http://leo.test/scores/').searchParams
      .get('srsearch')
      .toLowerCase()
      .split(' ')
    const search = titles
      .filter(title => words.every(word => title.toLowerCase().includes(word)))
      .map(title => ({ title }))
    return { json: async () => ({ query: { search } }) }
  }
  return asked
}

test('words are put as IMSLP writes them', () => {
  const pairs = {
    'brahms symphony 4 op 98': 'brahms symphony No.4 Op.98',
    'Brahms, Symphony no. 4': 'Brahms Symphony No.4',
    'haydn op.64 no5': 'haydn Op.64 No.5',
    'bach bwv 565': 'bach bwv 565',
    'mozart k 545': 'mozart k 545',
    '3 wind quintets': '3 wind quintets',
  }
  for (const [typed, asked] of Object.entries(pairs))
    assert.equal(asAsked(typed), asked)
})

test('a search is put so that IMSLP answers it', async () => {
  const asked = having('Symphony No.4, Op.98 (Brahms, Johannes)')
  assert.deepEqual(await search('brahms symphony 4'), [
    'Symphony No.4, Op.98 (Brahms, Johannes)',
  ])
  // It turns away an address that looks to end in a file's name, such as "No.4".
  assert.match(asked[0], /\?srsearch=brahms\+symphony\+No\.4&.*format=json$/)
})

test('a search that finds nothing is put again as it was typed', async () => {
  const asked = having('3 Wind Quintets (Cambini, Giuseppe Maria)', 'Cambini 3')
  assert.deepEqual(await search('cambini 3 wind quintets'), [
    '3 Wind Quintets (Cambini, Giuseppe Maria)',
  ])
  assert.equal(asked.length, 2)
})

test('a search with no answer says so', async () => {
  globalThis.fetch = async () => new Response('<h1>Not found</h1>')
  await assert.rejects(search('brahms'), /cannot reach IMSLP/)
})

test('a title is a work and its composer', () => {
  assert.deepEqual(named('Songs (2), Op.3 (Schubert, Franz)'), {
    work: 'Songs (2), Op.3',
    composer: 'Schubert, Franz',
  })
  assert.equal(
    page('Erlkönig, D.328 (Schubert, Franz)'),
    'https://imslp.org/wiki/Erlk%C3%B6nig%2C_D.328_(Schubert%2C_Franz)',
  )
})

test('the editions are the files, under the headings they come under', () => {
  const found = editionsIn(`{{#fte:imslppage
| *****AUDIO***** =
===Synthesized/MIDI===
{{#fte:imslpaudio
|File Name 1=Sung.mp3
|File Description 1=Complete Recording
|Copyright=Public Domain
}}
| *****FILES***** =
{{#fte:imslpfile
|File Name 1=High.pdf
|File Description 1=High voice ({{K|g}})
|File Name 2=Low.pdf
|File Description 2=Low voice ({{K|D}})
|Editor={{LinkEd|Max|Friedlaender|1842|1934}}
|Publisher Information=''Songs''<br>{{P|Edition Peters||Leipzig|n.d.(1905)||20|9023}}
|Copyright=Public Domain
|Misc. Notes={{MiscLib|GB||{{GB-Lcm|26|A49}}}}
}}
===Arrangements and Transcriptions===
=====For 2 Pianos (Babcock)=====
{{#fte:imslpfile
|File Name 1=Two.pdf
|File Description 1=
|Publisher Information=[[Gaylon Babcock|G. Babcock]]
|Copyright=Creative Commons Attribution 4.0
}}
=====*For Violin (Ernst)=====
===Parts===
{{#fte:imslpfile
|File Name 1=Parts.pdf
|File Description 1=Clarinet (B{{flat}})
|Copyright=Public Domain
}}
| *****WORK INFO*****
`)
  assert.deepEqual(found, [
    {
      part: '',
      files: ['High voice (G minor)', 'Low voice (D major)'],
      publisher: 'Songs, Edition Peters, Leipzig, n.d.(1905)',
      editor: 'Max Friedlaender',
      copyright: 'Public Domain',
    },
    {
      part: 'Arrangements and Transcriptions · For 2 Pianos (Babcock)',
      files: ['Two.pdf'],
      publisher: 'G. Babcock',
      editor: '',
      copyright: 'Creative Commons Attribution 4.0',
    },
    {
      part: 'Parts',
      files: ['Clarinet (B♭)'],
      publisher: '',
      editor: '',
      copyright: 'Public Domain',
    },
  ])
})

test('markup is left out of what is read', () => {
  assert.equal(
    plain("''Vier [[Lieder|lieder]]''<br>{{P|X|Y & Z|Paris}} <b>2</b>"),
    'Vier lieder, Y & Z, Paris 2',
  )
})
