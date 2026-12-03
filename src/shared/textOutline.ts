/**
 * A text box's outline: a stroke around the strokes of its glyphs, the text
 * counterpart of a line's `strokeOutline`.
 *
 * Stored as ordinary CSS on the element, as the text shadow is: a
 * `-webkit-text-stroke` twice the outline's width, painted under the glyphs'
 * fill (`paint-order: stroke fill`), so the half inside each letter is hidden
 * and the half outside is the outline. The letters keep their own shapes and
 * weight. The player, the editor and the HTML round trip already carry both
 * declarations.
 *
 * A stroke written by hand or by an import, painted over the fill, is read
 * as an outline of half its width too, so it shows up in the control; the
 * first edit lays it under the fill.
 */

type Style = Record<string, string>;

export interface TextOutline {
  color: string;
  /** How far the outline reaches past each glyph's edge, canvas px. */
  width: number;
}

/** The declarations an outline is written as; the theme leaves them alone once set. */
export const TEXT_OUTLINE_PROPERTIES = ['-webkit-text-stroke', 'paint-order'] as const;

const round = (value: number): number => Math.round(value * 100) / 100 + 0;

/** The outline a text box's style draws, or null when it draws none. */
export function textOutline(style: Style): TextOutline | null {
  let width: number | null = null;
  let color: string | null = null;
  const shorthand = style['-webkit-text-stroke']?.trim();
  if (shorthand) {
    // Width and colour in either order; a colour may hold spaces (rgb(...)).
    const length = shorthand.match(/(^|\s)(\d*\.?\d+)px(?=\s|$)/);
    if (length) {
      width = Number(length[2]);
      color = (shorthand.slice(0, length.index) + shorthand.slice(length.index! + length[0].length)).trim() || null;
    }
  }
  const longWidth = style['-webkit-text-stroke-width']?.trim().match(/^(\d*\.?\d+)px$/);
  if (longWidth) width = Number(longWidth[1]);
  color = style['-webkit-text-stroke-color']?.trim() || color;
  if (width === null || !(width > 0)) return null;
  return { color: color ?? 'currentcolor', width: round(width / 2) };
}

/** Write (or, with null, remove) a text box's outline. */
export function setTextOutline(style: Style, outline: TextOutline | null): void {
  delete style['-webkit-text-stroke-width'];
  delete style['-webkit-text-stroke-color'];
  if (!outline || !(outline.width > 0)) {
    delete style['-webkit-text-stroke'];
    delete style['paint-order'];
    return;
  }
  style['-webkit-text-stroke'] = `${round(outline.width * 2)}px ${outline.color}`;
  style['paint-order'] = 'stroke fill';
}
