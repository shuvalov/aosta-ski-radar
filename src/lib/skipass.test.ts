import { describe, expect, it } from 'vitest';
import { compareSkiPasses, getPilaPrice, getRegionalPrice } from './skipass';

describe('ski-pass cost comparison engine (2026/27)', () => {
  it('returns exact 2026/27 regional multi-day prices', () => {
    expect(getRegionalPrice(3)).toBe(221);
    expect(getRegionalPrice(4)).toBe(289);
    expect(getRegionalPrice(5)).toBe(348);
    expect(getRegionalPrice(6)).toBe(406);
    expect(getRegionalPrice(7)).toBe(460);
    expect(getRegionalPrice(8)).toBe(513);
    expect(getRegionalPrice(9)).toBe(560);
    expect(getRegionalPrice(10)).toBe(606);
  });

  it('respects user-editable Pila price overrides', () => {
    expect(getPilaPrice(6)).toEqual({ price: 312, bonusOtherDays: 2 });
    expect(getPilaPrice(6, { 6: 325 })).toEqual({ price: 325, bonusOtherDays: 2 });
  });

  it('computes group totals and highlights Magic Skipass exclusions', () => {
    const res = compareSkiPasses({
      skiDays: 6,
      skiersCount: 2,
      status: {
        status: 'ok',
        fetchedAt: '2026-12-20T08:00:00Z',
        resorts: {
          crevacol: { liftsOpen: 2, liftsTotal: 3, slopesOpen: 8, slopesTotal: 12, lastUpdate: null },
          cogne: { liftsOpen: 2, liftsTotal: 4, slopesOpen: 4, slopesTotal: 8, lastUpdate: null },
        },
      },
    });

    const regional = res.options.find((o) => o.id === 'regional')!;
    const pila = res.options.find((o) => o.id === 'pila')!;
    const magic = res.options.find((o) => o.id === 'magic')!;

    expect(regional.totalPrice).toBe(406 * 2);
    expect(pila.totalPrice).toBe(312 * 2);
    expect(magic.totalPrice).toBe(100 * 2);
    expect(magic.caveatsRu.some((c) => c.includes('НЕ включает'))).toBe(true);
    expect(magic.prosRu.some((p) => p.includes('12/20'))).toBe(true);
    expect(res.recommendationTitleRu.length).toBeGreaterThan(5);
  });
});
