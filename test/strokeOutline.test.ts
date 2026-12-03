import { describe, expect, it } from 'vitest';
import { emptyDeck, parseDeck, type ShapeEl } from '../src/shared/deck.js';
import { elementFromNode, slideToHtml, type MeasuredNode } from '../src/shared/htmlSlides.js';
import { shapeSvg, strokeOutlineSvg } from '../src/shared/shapeSvg.js';
import { shapeToTextBox } from '../src/shared/shapeText.js';

/**
 * A stroke around the stroke: the line's own marks, drawn underneath in the
 * outline's colour and grown by its width on every side.
 */

function line(over: Partial<ShapeEl> = {}): ShapeEl {
  return {
    id: 'l', type: 'shape', shape: 'line', x: 0, y: 0, w: 400, h: 2, rot: 0, z: 1, opacity: 1,
    class: [], style: {}, fill: null, stroke: '#111111', strokeWidth: 4, radius: 0,
    path: null, pathSize: null, arrowStart: false, arrowEnd: false, control: null, ...over,
  } as ShapeEl;
}

const OUTLINE = { color: '#ffffff', width: 3 };

/** The casing group's markup, and what is drawn over it. */
function split(svg: string): { casing: string; line: string } {
  const match = svg.match(/<g class="stroke-outline">(.*?)<\/g>(.*)<\/svg>$/);
  expect(match, 'no outline group').toBeTruthy();
  return { casing: match![1], line: match![2] };
}

const attr = (markup: string, name: string): string | undefined =>
  markup.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];

describe('a stroke outline', () => {
  it('draws nothing extra without one, or on a line with no stroke, or on a box', () => {
    expect(shapeSvg(line())).not.toContain('stroke-outline');
    expect(shapeSvg(line({ strokeOutline: OUTLINE, stroke: null }))).not.toContain('stroke-outline');
    expect(shapeSvg(line({ strokeOutline: OUTLINE, strokeWidth: 0 }))).not.toContain('stroke-outline');
    expect(shapeSvg(line({ shape: 'rect', w: 200, h: 100, strokeOutline: OUTLINE }))).not.toContain('stroke-outline');
    expect(shapeSvg(line({ shape: 'ellipse', w: 200, h: 100, strokeOutline: OUTLINE }))).not.toContain('stroke-outline');
  });

  it('leaves the line itself exactly as it was drawn without one', () => {
    for (const over of [{}, { arrowEnd: true }, { strokeDash: 'dashed' as const }, { control: { x: 200, y: -80 }, arrowStart: true }]) {
      const plain = shapeSvg(line(over));
      const outlined = shapeSvg(line({ ...over, strokeOutline: OUTLINE }));
      expect(outlined.replace(/<g class="stroke-outline">.*?<\/g>/, '')).toBe(plain);
    }
  });

  it('lays a straight line wider by the outline on each side, running on past both ends', () => {
    const { casing, line: drawn } = split(shapeSvg(line({ strokeOutline: OUTLINE })));
    expect(drawn).toContain('x1="0" y1="1" x2="400" y2="1"');
    expect(casing).toContain('x1="-3" y1="1" x2="403" y2="1"');
    expect(attr(casing, 'stroke')).toBe('#ffffff');
    expect(attr(casing, 'stroke-width')).toBe('10');
  });

  it('rings an arrowhead with the outline, rounding its corners', () => {
    const { casing } = split(shapeSvg(line({ arrowEnd: true, strokeOutline: OUTLINE })));
    const head = casing.match(/<path[^>]*\/>/)![0];
    expect(attr(head, 'fill')).toBe('#ffffff');
    expect(attr(head, 'stroke')).toBe('#ffffff');
    expect(attr(head, 'stroke-width')).toBe('6');
    expect(attr(head, 'stroke-linejoin')).toBe('round');
    expect(head).not.toContain('class=');
  });

  it('grows each dash into its gaps, and keeps a dotted line round', () => {
    // Dashes 12 long with gaps of 8; cased, 18 with gaps of 2, from the run-on start.
    const dashed = split(shapeSvg(line({ strokeDash: 'dashed', strokeOutline: OUTLINE }))).casing;
    expect(attr(dashed, 'stroke-dasharray')).toBe('18 2');
    expect(attr(dashed, 'stroke-dashoffset')).toBeUndefined();
    const dotted = split(shapeSvg(line({ strokeDash: 'dotted', strokeOutline: OUTLINE }))).casing;
    expect(attr(dotted, 'stroke-dasharray')).toBe('0 8');
    expect(attr(dotted, 'stroke-linecap')).toBe('round');
    expect(dotted).toContain('x1="0" y1="1" x2="400" y2="1"');
  });

  it('shifts a curve\'s grown dashes back by the outline, its square ends inside its dots', () => {
    const { casing } = split(shapeSvg(line({ control: { x: 200, y: -80 }, strokeDash: 'dashed', strokeOutline: OUTLINE })));
    const stroke = casing.match(/<path[^>]*\/>/)![0];
    expect(attr(stroke, 'stroke-dasharray')).toBe('18 2');
    expect(attr(stroke, 'stroke-dashoffset')).toBe('3');
    // Its round ends, drawn as dots, are ringed.
    expect(casing.match(/<circle[^>]*stroke-width="6"/g)).toHaveLength(2);
  });

  it('cases a path, keeping its fill out of the casing', () => {
    const shape = line({
      shape: 'path', w: 200, h: 100, path: 'M 0 0 L 200 0 L 200 100 Z', pathSize: { w: 200, h: 100 },
      fill: '#ff0000', strokeOutline: OUTLINE,
    });
    const { casing } = split(shapeSvg(shape));
    expect(attr(casing, 'fill')).toBe('none');
    expect(attr(casing, 'stroke-width')).toBe('10');
  });

  it('runs a marker stroke on past its square ends, and drops its see-through ink and filters', () => {
    const marker = split(shapeSvg(line({ strokeStyle: 'marker', strokeWidth: 20, strokeOutline: OUTLINE }))).casing;
    expect(attr(marker, 'd')).toMatch(/^M -3 1 L 0 1 L 400 1 L 403 1$/);
    expect(marker).not.toContain('opacity');
    const pencil = split(shapeSvg(line({ strokeStyle: 'pencil', strokeOutline: OUTLINE }))).casing;
    expect(pencil).not.toContain('filter');
    const brush = split(shapeSvg(line({ strokeStyle: 'brush', strokeWidth: 12, strokeOutline: OUTLINE }))).casing;
    expect(attr(brush, 'stroke-width')).toBe('6');
    expect(brush).not.toContain('filter');
  });

  it('escapes the colour it is given', () => {
    expect(strokeOutlineSvg('<line x1="0" y1="0" x2="1" y2="0" stroke="#000" stroke-width="2"/>', { color: '"><script>', width: 1 }))
      .not.toContain('"><script>');
  });

  it('is dropped when the line becomes a text box', () => {
    const box = shapeToTextBox(line({ shape: 'rect', w: 200, h: 100, strokeOutline: OUTLINE }));
    expect('strokeOutline' in box).toBe(false);
  });
});

describe('a stroke outline in the authoring HTML', () => {
  const nodeWith = (dataset: Record<string, string>): MeasuredNode => ({
    tag: 'div', elementId: null, classes: [], style: {}, html: '', attrs: {}, rotation: 0, opacity: 1,
    rect: { x: 0, y: 0, w: 400, h: 2 },
    dataset: { element: 'shape', shape: 'line', stroke: '#111111', strokeWidth: '4', ...dataset },
  });

  it('writes the outline and reads it back', () => {
    const deck = emptyDeck('Outline');
    deck.slides[0].elements = [line({ strokeOutline: OUTLINE }), line({ id: 'plain' })];
    const html = slideToHtml(parseDeck(deck).slides[0], { w: 1920, h: 1080 });
    expect(html.match(/data-outline-color="#ffffff" data-outline-width="3"/g)).toHaveLength(1);
    expect(elementFromNode(nodeWith({ outlineColor: '#ffffff', outlineWidth: '3' }), 'a', 1))
      .toMatchObject({ strokeOutline: OUTLINE });
  });

  it('ignores an outline with no colour or no width', () => {
    for (const dataset of [{ outlineColor: '#ffffff' } as Record<string, string>, { outlineWidth: '3' }, { outlineColor: '#fff', outlineWidth: '0' }, { outlineColor: '#fff', outlineWidth: 'x' }]) {
      expect('strokeOutline' in elementFromNode(nodeWith(dataset), 'a', 1)!).toBe(false);
    }
  });
});
