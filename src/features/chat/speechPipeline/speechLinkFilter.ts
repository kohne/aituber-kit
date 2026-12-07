// Markdown links with HTTP(S) destinations, optionally wrapped as citations.
const link = /(\()?\[([^\[\]\r\n]+)\]\(https?:\/\/[^\s<>()]+\)(\))?/
// A chunk may end at any point before the destination's closing parenthesis.
const partialLink = /\(?\[[^\[\]\r\n]*(?:\](?:\([^\s<>()]*)?)?$|\($/
const linkOrPartial = new RegExp(`${link.source}|${partialLink.source}`, 'gi')

export class SpeechLinkFilter {
  private pending = ''

  push(text: string, done = false): string {
    const input = this.pending + text
    this.pending = ''
    return input.replace(
      linkOrPartial,
      (match, opening, label, closing, offset: number) => {
        const awaitingCitationClose = opening && !closing
        if (
          !done &&
          (!label || awaitingCitationClose) &&
          offset + match.length === input.length
        ) {
          this.pending = match
          return ''
        }
        if (!label) return match
        if (opening && closing) return ''
        return `${opening ?? ''}${label}${closing ?? ''}`
      }
    )
  }
}
