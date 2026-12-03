// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { parseDeck, type ShapeEl, type SlideElement } from '../src/shared/deck.js';
import { Inspector } from '../src/renderer/editor/inspector.js';
import { EditorStore } from '../src/renderer/editor/store.js';

/** Stroke → Outline: a stroke around the stroke, its colour and its width. */

function setup(): { store: EditorStore; host: HTMLElement } {
  if (!('ResizeObserver' in globalThis)) {
    (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    };
  }
  const deck = parseDeck({
    version: 1,
    slides: [{
      id: 's',
      elements: [
        { id: 'line', type: 'shape', shape: 'line', x: 100, y: 100, w: 400, h: 2, stroke: '#111111', strokeWidth: 6 },
        { id: 'other', type: 'shape', shape: 'arrow', x: 100, y: 300, w: 400, h: 2, stroke: '#111111', strokeWidth: 2, arrowEnd: true },
      ],
    }],
  });
  const store = new EditorStore(deck, '/tmp/stroke-outline-inspector');
  const host = document.createElement('aside');
  document.body.replaceChildren(host);
  new Inspector(host, store);
  return { store, host };
}

const shape = (store: EditorStore, id: string): ShapeEl =>
  store.get().deck.slides[0].elements.find((element) => element.id === id) as ShapeEl;

function widthInput(host: HTMLElement): HTMLInputElement {
  const row = host.querySelector<HTMLElement>('.shape-stroke-options .stroke-outline-fields');
  expect(row, 'no outline row').toBeTruthy();
  return row!.querySelector<HTMLInputElement>('input[type="number"]')!;
}

function type(input: HTMLInputElement, value: string): void {
  input.value = value;
  input.dispatchEvent(new Event('change'));
}

describe('the stroke outline fields', () => {
  it('turns an outline on with a width, white until given a colour, and off when cleared', () => {
    const { store, host } = setup();
    store.select(['line']);
    expect(widthInput(host).value).toBe('');
    expect(widthInput(host).placeholder).toBe('None');
    type(widthInput(host), '3');
    expect(shape(store, 'line').strokeOutline).toEqual({ color: '#ffffff', width: 3 });
    expect(host.querySelector('.stroke-outline-fields .color-picker-trigger')?.getAttribute('aria-label')).toBe('Outline: #ffffff');
    type(widthInput(host), '');
    expect('strokeOutline' in shape(store, 'line')).toBe(false);
  });

  it('sets the same outline on every selected line, and blanks a width they do not share', () => {
    const { store, host } = setup();
    store.select(['line', 'other']);
    type(widthInput(host), '2');
    expect(shape(store, 'line').strokeOutline).toEqual({ color: '#ffffff', width: 2 });
    expect(shape(store, 'other').strokeOutline).toEqual({ color: '#ffffff', width: 2 });
    store.updateSelected((element) => {
      if (element.type === 'shape' && element.id === 'other') element.strokeOutline = { color: '#ffffff', width: 5 };
    });
    expect(widthInput(host).value).toBe('');
  });
});

describe('the text outline fields', () => {
  function setupText(): { store: EditorStore; host: HTMLElement } {
    if (!('ResizeObserver' in globalThis)) {
      (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
      };
    }
    const deck = parseDeck({
      version: 1,
      slides: [{
        id: 's',
        elements: [
          { id: 'a', type: 'text', x: 100, y: 100, w: 600, h: 120, html: 'Title' },
          { id: 'b', type: 'text', x: 100, y: 300, w: 600, h: 120, html: 'Body' },
        ],
      }],
    });
    const store = new EditorStore(deck, '/tmp/text-outline-inspector');
    const host = document.createElement('aside');
    document.body.replaceChildren(host);
    new Inspector(host, store);
    return { store, host };
  }
  const text = (store: EditorStore, id: string) =>
    store.get().deck.slides[0].elements.find((element) => element.id === id) as Extract<SlideElement, { type: 'text' }>;
  const input = (host: HTMLElement): HTMLInputElement => {
    const row = host.querySelector<HTMLElement>('.text-outline-options .text-outline-fields');
    expect(row, 'no text outline row').toBeTruthy();
    return row!.querySelector<HTMLInputElement>('input[type="number"]')!;
  };

  it('outlines a text box\'s letters, keeps the outline from the theme, and takes it off', () => {
    const { store, host } = setupText();
    store.select(['a']);
    const headings = [...host.querySelectorAll('.insp-subtitle')].map((heading) => heading.textContent);
    expect(headings.indexOf('Text outline')).toBe(headings.indexOf('Text shadow') - 1);
    type(input(host), '2');
    expect(text(store, 'a').style).toMatchObject({ '-webkit-text-stroke': '4px #ffffff', 'paint-order': 'stroke fill' });
    expect(text(store, 'a').overrides).toEqual(expect.arrayContaining(['-webkit-text-stroke', 'paint-order']));
    expect(input(host).value).toBe('2');
    type(input(host), '');
    expect(text(store, 'a').style['-webkit-text-stroke']).toBeUndefined();
    expect(text(store, 'a').style['paint-order']).toBeUndefined();
    expect(text(store, 'a').overrides ?? []).not.toContain('paint-order');
  });

  it('outlines every selected text box alike', () => {
    const { store, host } = setupText();
    store.select(['a', 'b']);
    type(input(host), '1.5');
    for (const id of ['a', 'b']) expect(text(store, id).style['-webkit-text-stroke']).toBe('3px #ffffff');
  });
});
