/**
 * Seven-segment glyphs. Segment names follow the usual convention:
 *
 *      aaa
 *     f   b
 *      ggg
 *     e   c
 *      ddd
 */
export const SEVEN_SEGMENT_FONT: Readonly<Record<string, string>> = {
  ' ': '',
  '0': 'abcdef',
  '1': 'bc',
  '2': 'abdeg',
  '3': 'abcdg',
  '4': 'bcfg',
  '5': 'acdfg',
  '6': 'acdefg',
  '7': 'abc',
  '8': 'abcdefg',
  '9': 'abcdfg',
  '-': 'g',
  _: 'd',
  '°': 'abfg',
  A: 'abcefg',
  b: 'cdefg',
  C: 'adef',
  c: 'deg',
  d: 'bcdeg',
  E: 'adefg',
  F: 'aefg',
  G: 'acdef',
  H: 'bcefg',
  h: 'cefg',
  I: 'ef',
  J: 'bcde',
  L: 'def',
  n: 'ceg',
  o: 'cdeg',
  P: 'abefg',
  q: 'abcfg',
  r: 'eg',
  S: 'acdfg',
  t: 'defg',
  U: 'bcdef',
  u: 'cde',
  y: 'bcdfg',
};

/**
 * Segments for a character. Falls back to the other letter case, then to
 * blank for characters a seven-segment digit cannot show.
 */
export function glyphFor(char: string): string {
  return (
    SEVEN_SEGMENT_FONT[char] ??
    SEVEN_SEGMENT_FONT[char.toUpperCase()] ??
    SEVEN_SEGMENT_FONT[char.toLowerCase()] ??
    ''
  );
}
