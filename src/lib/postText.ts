import type { Block } from '../data'

/*
  Plain-text bodies for the admin editor. A blank line starts a new block:

    ## Heading
    ### Subheading
    > Quote
    - List item
    ![Image description](/files/media/…)
    !file[Download name](/files/pdfs/…)

  Everything else is a paragraph. Inline **bold**, `code` and [links](url)
  work through the normal block renderer.
*/
const IMAGE = /^!\[([^\]]*)\]\((\S+)\)$/
const FILE = /^!file\[([^\]]*)\]\((\S+)\)$/

export function blocksFromText(text: string): Block[] {
  const chunks = text
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((c) => c.trim())
    .filter(Boolean)

  return chunks.map((chunk): Block => {
    if (chunk.startsWith('### ')) return { type: 'h3', text: chunk.slice(4).trim() }
    if (chunk.startsWith('## ')) return { type: 'h2', text: chunk.slice(3).trim() }
    if (chunk.startsWith('> ')) return { type: 'quote', text: chunk.replace(/^> ?/gm, '').trim() }
    const image = chunk.match(IMAGE)
    if (image) return { type: 'image', cover: { src: image[2], alt: image[1] || 'Image' } }
    const file = chunk.match(FILE)
    if (file) return { type: 'file', href: file[2], name: file[1] || 'Download' }
    const lines = chunk.split('\n').map((l) => l.trim())
    if (lines.length > 1 && lines.every((l) => /^[-*] /.test(l))) {
      return { type: 'list', items: lines.map((l) => l.slice(2).trim()).filter(Boolean) }
    }
    return { type: 'p', text: chunk.replace(/\n/g, ' ') }
  })
}

/** The editor's starting text for an existing post. */
export function textFromBlocks(blocks: Block[]): string {
  return blocks
    .map((b) => {
      switch (b.type) {
        case 'p':
          return b.text
        case 'h2':
          return `## ${b.text}`
        case 'h3':
          return `### ${b.text}`
        case 'quote':
          return `> ${b.text}`
        case 'list':
          return b.items.map((i) => `- ${i}`).join('\n')
        case 'image':
          return 'src' in b.cover ? `![${b.cover.alt.replace(/\n/g, ' ')}](${b.cover.src})` : ''
        case 'file':
          return `!file[${b.name}](${b.href})`
        default:
          return ''
      }
    })
    .filter(Boolean)
    .join('\n\n')
}
