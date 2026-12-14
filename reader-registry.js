// Host-only registry. Preset tools read the current instance through ctx.arxivReader.
const MAX_SESSIONS = 40
export const MAX_PAPERS = 12
const MAX_PAPER_BYTES = 64 * 1024 * 1024
const MAX_TOOL_TEXT = 12_000

export function inlineText(inlines = []) {
  return inlines.map((inline) => {
    if (inline.type === 'math') return ` ${inline.text} `
    if (inline.type === 'break') return '\n'
    if (inline.type === 'image') return inline.alt ?? ''
    return inline.text ?? inlineText(inline.children)
  }).join('')
}

export function blockText(block) {
  switch (block.type) {
    case 'section-title': return inlineText(block.inlines)
    case 'list': return block.items.map(item => item.blocks.map(blockText).join('\n')).join('\n')
    case 'figure': return [inlineText(block.caption), ...block.images.map(image => image.alt)].filter(Boolean).join('\n')
    case 'math': return block.math.text
    case 'table': return [inlineText(block.caption), ...block.rows.map(row => row.map(cell => inlineText(cell.inlines)).join(' | '))].filter(Boolean).join('\n')
    default: return inlineText(block.inlines)
  }
}

export function* flattenBlocks(blocks) {
  for (const block of blocks) {
    yield block
    if (block.type === 'list') {
      for (const item of block.items) yield* flattenBlocks(item.blocks)
    }
  }
}

export function sectionTitleBlock(section) {
  return { id: `${section.id}:heading`, type: 'section-title', inlines: [{ type: 'text', text: section.title }] }
}

export function sourceBlock(paper, id) {
  if (id === 'paper:title') return { id, type: 'section-title', inlines: [{ type: 'text', text: paper.title }] }
  for (const section of paper.sections) {
    const title = sectionTitleBlock(section)
    if (title.id === id && section.title) return title
    for (const block of flattenBlocks(section.blocks)) if (block.id === id) return block
  }
  return undefined
}

function indexOf(paper) {
  return paper.sections.map(section => ({ id: section.id, title: section.title.slice(0, 300), level: section.level, blocks: section.blocks.length }))
}

const paperItem = paper => ({ paper, bytes: Buffer.byteLength(JSON.stringify(paper)) })

// Live tabs, admitted turns and inherited readers can point at the same immutable
// item. Count it once across the bounded registry (40 sessions, 12 tabs each).
function retainedBytes(entries) {
  const held = new Set()
  for (const entry of entries) {
    for (const item of entry.papers.values()) held.add(item)
    if (entry.turn?.papers) for (const item of entry.turn.papers.values()) held.add(item)
  }
  let total = 0
  for (const item of held) total += item.bytes
  return total
}

export class ReaderState {
  #sessions = new Map()

  #trim() {
    while (this.#sessions.size > MAX_SESSIONS ||
           (this.#sessions.size > 1 && retainedBytes(this.#sessions.values()) > MAX_PAPER_BYTES)) {
      this.#sessions.delete(this.#sessions.keys().next().value)
    }
  }

  #entry(sessionId, create) {
    let entry = this.#sessions.get(sessionId)
    if (entry !== undefined) this.#sessions.delete(sessionId)
    else if (create) entry = { papers: new Map(), live: null, turn: null }
    if (entry === undefined) return undefined
    this.#sessions.set(sessionId, entry)
    return entry
  }

  has(sessionId) { return this.#sessions.has(sessionId) }

  // Stage all tabs off-registry so a failed or canceled restore publishes nothing.
  async prepareTabs(sessionId, ids, load) {
    const source = this.#sessions.get(sessionId)?.papers
    const tabs = new Map(ids.map(id => [id, source?.get(id)]))
    let total = 0
    for (const id of ids) {
      const item = tabs.get(id) ?? paperItem(await load(id))
      total += item.bytes
      if (item.paper.id !== id || total > MAX_PAPER_BYTES) return null
      tabs.set(id, item)
    }
    return tabs
  }

  inherit(sourceId, targetId, papers, position) {
    if (!papers || this.has(targetId) || papers.size > MAX_PAPERS ||
        (papers.size ? !papers.has(position.paperId) : position.paperId !== null)) return false
    const target = { papers, live: null, turn: null }
    const source = this.#sessions.get(sourceId)
    // Refuse the transfer rather than evicting the source or its pinned turn.
    if (retainedBytes(source ? [source, target] : [target]) > MAX_PAPER_BYTES) return false
    this.#entry(sourceId, false)
    this.#sessions.set(targetId, target)
    this.update(targetId, position)
    this.#trim()
    return true
  }

  open(sessionId, paper) {
    const item = paperItem(paper)
    if (item.bytes > MAX_PAPER_BYTES) throw new RangeError('The parsed paper exceeds the reader size limit')
    const entry = this.#entry(sessionId, true)
    if (entry.turn && retainedBytes([entry.turn]) + item.bytes > MAX_PAPER_BYTES) {
      throw new RangeError('The current paper snapshot and new tab exceed the reader size limit')
    }
    entry.papers.delete(paper.id)
    entry.papers.set(paper.id, item)
    this.#trim()
    while (entry.papers.size > MAX_PAPERS || retainedBytes([entry]) > MAX_PAPER_BYTES) {
      this.close(sessionId, entry.papers.keys().next().value)
    }
    return paper
  }

  close(sessionId, paperId) {
    const entry = this.#entry(sessionId, false)
    entry?.papers.delete(paperId)
    if (entry?.live?.paperId === paperId) entry.live = null
  }

  paper(sessionId, paperId) { return this.#entry(sessionId, false)?.papers.get(paperId)?.paper }

  update(sessionId, { paperId, sectionId, blockId, language }) {
    const entry = this.#entry(sessionId, false)
    if (entry === undefined) return false
    if (paperId === null) {
      entry.live = null
      return true
    }
    const paper = entry.papers.get(paperId)?.paper
    if (paper === undefined) return false
    const section = paper.sections.find(item => item.id === sectionId) ?? paper.sections[0]
    const block = section === undefined || blockId == null ? undefined : [...flattenBlocks(section.blocks)].find(item => item.id === blockId)
    entry.live = { paperId, sectionId: section?.id ?? null, blockId: block?.id ?? null, language: language ?? null }
    return true
  }

  snapshot(sessionId, turn) {
    const entry = this.#entry(sessionId, false)
    if (entry === undefined || entry.turn?.turn === turn) return null
    const position = entry.live
    entry.turn = { turn, position, papers: new Map(entry.papers) }
    if (position === null) return null
    const paper = entry.turn.papers.get(position.paperId)?.paper
    const section = paper?.sections.find(item => item.id === position.sectionId)
    return { ...position, title: paper?.title, sectionTitle: section?.title }
  }

  inspect(sessionId, turn, { action = 'current', paperId, sectionId, blockId, offset = 0, limit = 5 } = {}) {
    const state = this.#entry(sessionId, false)?.turn
    if (state == null || state.turn !== turn) return { error: 'There is no paper snapshot for this turn.' }
    if (action === 'open_tabs') return [...state.papers.values()].map(({ paper: { id, title } }) => ({ id, title: title.slice(0, 300) }))
    const paper = state.papers.get(paperId ?? state.position?.paperId)?.paper
    if (paper === undefined) return { error: 'No matching paper was open when this turn began.' }
    const base = { id: paper.id, title: paper.title.slice(0, 300), url: paper.htmlUrl }
    if (action === 'current') return { ...base, position: state.position?.paperId === paper.id ? state.position : null, sections: indexOf(paper).slice(0, 16), totalSections: paper.sections.length }
    if (action === 'outline') return { ...base, nextOffset: offset + limit < paper.sections.length ? offset + limit : null, sections: indexOf(paper).slice(offset, offset + limit) }
    const section = paper.sections.find(item => item.id === (sectionId ?? state.position?.sectionId))
    if (section === undefined) return { error: 'No matching section; call outline to list section IDs.' }
    const blocks = blockId == null ? section.blocks.slice(offset, offset + limit) : [...flattenBlocks(section.blocks)].filter(item => item.id === blockId)
    if (blocks.length === 0 && blockId != null) return { error: 'No matching paragraph in this section.' }
    let remaining = MAX_TOOL_TEXT
    return {
      ...base, section: { id: section.id, title: section.title.slice(0, 300) },
      nextOffset: blockId == null && offset + limit < section.blocks.length ? offset + limit : null,
      blocks: blocks.map((block) => {
        const text = blockText(block)
        const shown = text.slice(0, Math.min(remaining, 3_000))
        remaining -= shown.length
        return { id: block.id, type: block.type, text: shown, ...(shown.length < text.length ? { truncated: true } : {}) }
      }),
    }
  }

  forget(sessionId) {
    this.#sessions.delete(sessionId)
  }
}
