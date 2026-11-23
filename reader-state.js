// Reader state is scoped to an exact DSH session and is never executable input.
export const READER_PRESET = 'arxiv-reader'
const MAX_SESSIONS = 40
const MAX_PAPERS = 12
const MAX_PAPER_BYTES = 64 * 1024 * 1024
const MAX_TOOL_TEXT = 12_000

export function inlineText(inlines = []) {
  return inlines.map((inline) => {
    if (inline.type === 'math') return ` ${inline.text} `
    if (inline.type === 'break') return '\n'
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

export class ReaderState {
  #sessions = new Map()
  #bytes = 0

  #syncBytes(entry) {
    const held = new Set(entry.papers.values())
    for (const item of entry.turn?.papers.values() ?? []) held.add(item)
    const total = [...held].reduce((sum, item) => sum + item.bytes, 0)
    this.#bytes += total - entry.bytes
    entry.bytes = total
  }

  #entry(sessionId, create) {
    let entry = this.#sessions.get(sessionId)
    if (entry !== undefined) this.#sessions.delete(sessionId)
    else if (create) entry = { papers: new Map(), bytes: 0, live: null, turn: null }
    if (entry === undefined) return undefined
    this.#sessions.set(sessionId, entry)
    while (this.#sessions.size > MAX_SESSIONS) {
      const oldest = this.#sessions.keys().next().value
      this.#bytes -= this.#sessions.get(oldest).bytes
      this.#sessions.delete(oldest)
    }
    return entry
  }

  open(sessionId, paper) {
    const bytes = Buffer.byteLength(JSON.stringify(paper))
    if (bytes > MAX_PAPER_BYTES) throw new RangeError('The parsed paper exceeds the reader size limit')
    const entry = this.#entry(sessionId, true)
    const prior = entry.papers.get(paper.id)
    if (prior !== undefined) entry.papers.delete(paper.id)
    this.#syncBytes(entry)
    if ((entry.turn ? [...new Set(entry.turn.papers.values())].reduce((sum, item) => sum + item.bytes, 0) : 0) + bytes > MAX_PAPER_BYTES) {
      if (prior !== undefined) entry.papers.set(paper.id, prior)
      this.#syncBytes(entry)
      throw new RangeError('The current paper snapshot and new tab exceed the reader size limit')
    }
    entry.papers.set(paper.id, { paper, bytes })
    this.#syncBytes(entry)
    while (this.#bytes > MAX_PAPER_BYTES && this.#sessions.size > 1) {
      const oldest = this.#sessions.keys().next().value
      this.#bytes -= this.#sessions.get(oldest).bytes
      this.#sessions.delete(oldest)
    }
    while (entry.papers.size > MAX_PAPERS || this.#bytes > MAX_PAPER_BYTES) {
      const oldest = entry.papers.keys().next().value
      this.close(sessionId, oldest)
    }
    return paper
  }

  close(sessionId, paperId) {
    const entry = this.#entry(sessionId, false)
    const prior = entry?.papers.get(paperId)
    if (prior !== undefined) {
      entry.papers.delete(paperId)
      this.#syncBytes(entry)
    }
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
    this.#syncBytes(entry)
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
    const entry = this.#sessions.get(sessionId)
    if (entry !== undefined) this.#bytes -= entry.bytes
    this.#sessions.delete(sessionId)
  }
}
