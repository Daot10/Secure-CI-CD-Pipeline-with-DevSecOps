import { describe, expect, it } from 'vitest';
import {
  BUILTIN_TEMPLATES,
  DEFAULT_TEMPLATE_ID,
  TEMPLATE_CATEGORIES,
  getTemplate,
  getTemplateOrDefault,
  templatesByCategory,
  templatesGrouped,
} from './templates';
import type { Template } from '@/types';

function custom(over: Partial<Template> = {}): Template {
  return {
    ...BUILTIN_TEMPLATES[0],
    id: 'custom-1',
    name: 'Custom',
    builtin: false,
    category: 'generic',
    ...over,
  };
}

describe('built-in templates', () => {
  it('exposes a template for every category tab', () => {
    for (const { id } of TEMPLATE_CATEGORIES) {
      expect(templatesByCategory(id).length).toBeGreaterThan(0);
    }
  });

  it('has unique ids and a default template', () => {
    const ids = BUILTIN_TEMPLATES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain(DEFAULT_TEMPLATE_ID);
    expect(BUILTIN_TEMPLATES.find((t) => t.id === DEFAULT_TEMPLATE_ID)?.isDefault).toBe(true);
  });

  it('marks every built-in template as builtin with a description', () => {
    for (const t of BUILTIN_TEMPLATES) {
      expect(t.builtin).toBe(true);
      expect(t.name.length).toBeGreaterThan(0);
      expect(t.description.length).toBeGreaterThan(0);
    }
  });

  it('keeps all sample prices in integer minor units', () => {
    for (const t of BUILTIN_TEMPLATES) {
      for (const line of t.sampleItems) {
        expect(Number.isInteger(line.unitPrice)).toBe(true);
        expect(line.unitPrice).toBeGreaterThanOrEqual(0);
        expect(Number.isInteger(line.discountValue)).toBe(true);
      }
    }
  });

  it('only gives the flagship template a livestock-style sample', () => {
    const flagship = getTemplate('pet-shop');
    expect(flagship?.sampleItems.some((i) => i.section === 'LIVE ANIMALS')).toBe(true);
  });

  it('does not share mutable sample arrays between calls', () => {
    const first = getTemplate('coffee-bar')!;
    first.sampleItems[0].description = 'mutated';
    expect(BUILTIN_TEMPLATES.find((t) => t.id === 'coffee-bar')!.sampleItems[0].description).toBe(
      'Flat white',
    );
  });

  it('does not share flag objects between templates', () => {
    const a = getTemplate('coffee-bar')!;
    const b = getTemplate('bistro')!;
    a.layout.flags.showTable = false;
    expect(b.layout.flags.showTable).toBe(true);
  });
});

describe('lookup helpers', () => {
  it('finds a template by id', () => {
    expect(getTemplate('bistro')?.name).toBe('Neighbourhood Bistro');
  });

  it('returns undefined for an unknown id', () => {
    expect(getTemplate('nope')).toBeUndefined();
  });

  it('falls back to the default template for an unknown id', () => {
    expect(getTemplateOrDefault('nope').id).toBe(DEFAULT_TEMPLATE_ID);
  });

  it('finds custom templates passed in a list', () => {
    const list = [...BUILTIN_TEMPLATES, custom()];
    expect(getTemplate('custom-1', list)?.name).toBe('Custom');
    expect(templatesByCategory('generic', list).map((t) => t.id)).toContain('custom-1');
  });

  it('groups every template exactly once', () => {
    const list = [...BUILTIN_TEMPLATES, custom()];
    const grouped = templatesGrouped(list);
    const flat = Object.values(grouped).flat();
    expect(flat).toHaveLength(list.length);
    expect(new Set(flat.map((t) => t.id)).size).toBe(list.length);
  });
});
