import { describe, expect, it } from 'vitest';
import { setTextOutline, textOutline } from '../src/shared/textOutline.js';

/** A text box's outline: a stroke twice its width, laid under the letters' fill. */
describe('a text outline', () => {
  it('is written as a stroke twice as wide, under the fill, and read back', () => {
    const style: Record<string, string> = { color: '#111111' };
    setTextOutline(style, { color: '#ffffff', width: 3 });
    expect(style).toEqual({ color: '#111111', '-webkit-text-stroke': '6px #ffffff', 'paint-order': 'stroke fill' });
    expect(textOutline(style)).toEqual({ color: '#ffffff', width: 3 });
  });

  it('is removed with everything it wrote, and the longhands an import left', () => {
    const style: Record<string, string> = {
      color: '#111111', '-webkit-text-stroke-width': '2px', '-webkit-text-stroke-color': 'red', 'paint-order': 'stroke',
    };
    setTextOutline(style, null);
    expect(style).toEqual({ color: '#111111' });
  });

  it('reads a stroke written by hand, its colour on either side, and the longhands over the shorthand', () => {
    expect(textOutline({ '-webkit-text-stroke': 'rgb(255, 0, 0) 4px' })).toEqual({ color: 'rgb(255, 0, 0)', width: 2 });
    expect(textOutline({ '-webkit-text-stroke': '4px' })).toEqual({ color: 'currentcolor', width: 2 });
    expect(textOutline({ '-webkit-text-stroke': '4px red', '-webkit-text-stroke-width': '1px' })).toEqual({ color: 'red', width: 0.5 });
  });

  it('is none for no stroke, or one of no width', () => {
    expect(textOutline({})).toBeNull();
    expect(textOutline({ '-webkit-text-stroke': '0px red' })).toBeNull();
    expect(textOutline({ '-webkit-text-stroke-color': 'red' })).toBeNull();
  });
});
