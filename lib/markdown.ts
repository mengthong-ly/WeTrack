// Markdown → one line of plain text, for previews (task cards). Not a parser: drops the syntax <RichText> writes.
export function plainText(md: string) {
  return md
    .replace(/```[^\n]*\n?/g, "") // code fences
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "") // images
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1") // links → their text
    .replace(/^\s{0,3}(#{1,6}\s+|>\s?|[-*+]\s+(\[[ xX]\]\s+)?|\d+\.\s+)/gm, "") // headings, quotes, list and checklist markers
    .replace(/^\s*(-{3,}|\*{3,})\s*$/gm, "") // dividers
    .replace(/(?<!\\)(\*\*|__|~~|`|\*|_)(\S(?:.*?[^\s\\])?)\1/g, "$2") // bold, italic, strike, code
    .replace(/\\([\\`*_{}[\]()#+\-.!~>])/g, "$1") // escapes
    .replace(/&nbsp;/g, " ") // empty lines
    .replace(/\s+/g, " ")
    .trim()
}

// Images show only when they're our own uploads. One from another site would tell that site who opened the page, so
// it shows as a link instead (`RichText`, `MiniDoc`).
export const isUpload = (src: string | null | undefined): src is string => /^\/api\/attachments\/[\w-]+$/.test(src ?? "")

// A note's images apart from its words, so a feed can show them as a strip under the text. Ones from other sites stay
// in the text.
export function splitImages(md: string): { text: string; srcs: string[] } {
  const srcs: string[] = []
  const text = md
    .replace(/!\[[^\]]*\]\(([^)\s]+)[^)]*\)/g, (whole, src: string) => {
      if (!isUpload(src)) return whole
      srcs.push(src)
      return ""
    })
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
  return { text, srcs }
}
