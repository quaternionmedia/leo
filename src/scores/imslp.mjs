/**
 * IMSLP, the library of scores at imslp.org: finding a work there, and which
 * editions of it there are.
 *
 * Leo reads what IMSLP has, and downloads none of it: IMSLP asks that a person
 * does that, on its own page. A browser is not let read it from another site,
 * so Leo asks through its own server, which passes it on (see vite.config.js).
 */
export const SITE = 'https://imslp.org'
const API = '../imslp/api.php'

/** A work's page at IMSLP. */
export const page = title =>
  `${SITE}/wiki/${encodeURIComponent(title.replaceAll(' ', '_'))}`

/** A search on IMSLP's own page. */
export const searchPage = words =>
  `${SITE}/index.php?search=${encodeURIComponent(asAsked(words))}&title=Special:Search`

/** "Symphony No.4, Op.98 (Brahms, Johannes)" as its work and its composer. */
export function named(title) {
  const [, work, composer] = title.match(/^(.*) \(([^()]*)\)$/) || [, title, '']
  return { work, composer }
}

const BY_NUMBER = /^(op|no|nr)\.?$/i
const CATALOGUE = /^(bwv|k|kv|d|rv|hob|woo|s|wwv|hwv|twv|anh|book|vol)\.?$/i

/**
 * Words as IMSLP's search wants them, which must all be there as it writes
 * them: "brahms symphony 4 op 98" is "brahms symphony No.4 Op.98".
 */
export function asAsked(words) {
  const said = []
  for (const word of words.trim().split(/[\s,]+/)) {
    const before = said.at(-1)
    const [, start, number] = word.match(/^(op|no|nr)\.?(\d+\w*)$/i) || []
    if (number) {
      said.push(`${title(start)}.${number}`)
    } else if (/^\d+$/.test(word) && before && BY_NUMBER.test(before)) {
      said[said.length - 1] = `${title(before)}.${word}`
    } else if (
      /^\d{1,2}$/.test(word) &&
      before &&
      !CATALOGUE.test(before) &&
      !/\d$/.test(before)
    ) {
      said.push(`No.${word}`)
    } else {
      said.push(word)
    }
  }
  return said.filter(Boolean).join(' ')
}

const title = word => (/^op/i.test(word) ? 'Op' : 'No')

// What is asked for comes first, and `action` after it: IMSLP turns away an
// address whose last full stop looks like a file's ending, as in "No.4".
async function ask(first, rest) {
  try {
    const answer = await fetch(
      `${API}?${new URLSearchParams(first)}&${new URLSearchParams(rest)}&format=json`,
    )
    return (await answer.json()).query
  } catch {
    throw new Error('Leo cannot reach IMSLP from here.')
  }
}

/** The works at IMSLP that have all of some words, as their titles. */
export async function search(words) {
  const asked = asAsked(words)
  const found = await works(asked)
  // Its numbers may be none of "No.4"'s kind, as in "3 Wind Quintets".
  return found.length || asked === words ? found : works(words)
}

async function works(words) {
  const { search } = await ask(
    { srsearch: words },
    { action: 'query', list: 'search', srnamespace: 0, srlimit: 50 },
  )
  return search.map(({ title }) => title).filter(title => named(title).composer)
}

/** The editions of a work, by its title. */
export async function editions(work) {
  const { pages } = await ask(
    { titles: work },
    { action: 'query', prop: 'revisions', rvprop: 'content', redirects: 1 },
  )
  const text = Object.values(pages)[0].revisions?.[0]['*']
  if (!text) throw new Error('IMSLP has no such work.')
  return editionsIn(text)
}

/**
 * The editions a work's page tells of, in its own words: each `part`, the
 * headings it is under, `files`, `publisher`, `editor` and `copyright`.
 */
export function editionsIn(text) {
  const found = []
  let under = []
  const told =
    /^\| \*{5}(\w+)\*{5}|^(=+)\s*\*?(.+?)\s*=+\s*$|\{\{#fte:imslpfile\n([\s\S]*?)\n\}\}/gm
  for (const [, section, level, heading, body] of text.matchAll(told)) {
    if (section) {
      under = []
      continue
    }
    if (heading) {
      under = under.filter(one => one.level < level.length)
      under.push({ level: level.length, name: plain(heading) })
      continue
    }
    const says = Object.fromEntries(
      body
        .split(/\n(?=\|)/)
        .map(line => line.match(/^\|([^=]+)=([\s\S]*)$/))
        .filter(Boolean)
        .map(([, name, value]) => [name.trim(), value.trim()]),
    )
    const files = Object.keys(says)
      .filter(name => /^File Name \d+$/.test(name) && says[name])
      .map(name =>
        plain(says[name.replace('Name', 'Description')] || says[name]),
      )
    if (files.length) {
      found.push({
        part: under.map(({ name }) => name).join(' · '),
        files,
        publisher: plain(says['Publisher Information'] || ''),
        editor: plain(says.Editor || ''),
        copyright: plain(says.Copyright || ''),
      })
    }
  }
  return found
}

/** A page's own markup as words to read. */
export function plain(markup) {
  let words = markup
  // A template has others in it, so from the inside out.
  for (let before; before !== words;) {
    before = words
    words = words.replace(/\{\{([^{}|]*)\|?([^{}]*)\}\}/g, (_, name, rest) =>
      template(
        name.trim(),
        rest.split('|').map(one => one.trim()),
      ),
    )
  }
  return words
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/\[https?:\S+ ([^\]]*)\]/g, '$1')
    .replace(/<br\s*\/?>/gi, ', ')
    .replace(/<[^>]*>/g, '')
    .replace(/'{2,}/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[,\s]+|[,\s]+$/g, '')
}

function template(name, [first = '', second = '', third = '', fourth = '']) {
  switch (name) {
    case 'P': // a publisher, its name in full, its city, and the year
    case 'GP':
      return [second || first, third, fourth].filter(Boolean).join(', ')
    case 'FE':
      return 'First edition'
    case 'MssAu':
      return 'The composer’s manuscript'
    case 'LinkEd': // a person, by a first and a last name
    case 'LinkArr':
    case 'LinkName':
    case 'LinkComp':
      return `${first} ${second}`.trim()
    case 'LinkWork':
      return first
    case 'Plain': // an address, and what it is
      return second
    case 'K': // a key, the capitals major
      return first === first.toLowerCase()
        ? `${first.toUpperCase()} minor`
        : `${first} major`
    case 'flat':
      return '♭'
    case 'sharp':
      return '♯'
    default:
      return ''
  }
}
