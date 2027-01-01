/**
 * Tests for the deal helpers: duplicate detection, discounts and distance.
 */

import { hashDeal, calculateDiscountPercentage, calculateDistanceKm } from '../../src/utils/helpers.js';

describe('hashDeal', () => {
  it('gives the same hash for the same deal, so duplicates can be skipped', () => {
    expect(hashDeal('Bananas', 'store-1', 0.59)).toBe(hashDeal('Bananas', 'store-1', 0.59));
  });

  it('tells deals apart by title, store and price', () => {
    const base = hashDeal('Bananas', 'store-1', 0.59);
    expect(hashDeal('Apples', 'store-1', 0.59)).not.toBe(base);
    expect(hashDeal('Bananas', 'store-2', 0.59)).not.toBe(base);
    expect(hashDeal('Bananas', 'store-1', 0.69)).not.toBe(base);
  });
});

describe('calculateDiscountPercentage', () => {
  it('rounds to the nearest whole percent', () => {
    expect(calculateDiscountPercentage(10, 7.5)).toBe(25);
    expect(calculateDiscountPercentage(3, 2)).toBe(33);
  });

  it('gives 0 when there is no original price', () => {
    expect(calculateDiscountPercentage(0, 5)).toBe(0);
    expect(calculateDiscountPercentage(null, 5)).toBe(0);
  });
});

describe('calculateDistanceKm', () => {
  it('is 0 for the same point', () => {
    expect(calculateDistanceKm(42.3149, -83.0364, 42.3149, -83.0364)).toBe(0);
  });

  it('matches the known distance between Windsor and Toronto', () => {
    // Great-circle distance between the two city centres is about 332 km.
    expect(calculateDistanceKm(42.3149, -83.0364, 43.6532, -79.3832)).toBeCloseTo(332, -1);
  });

  it('is the same in both directions', () => {
    const there = calculateDistanceKm(42.3149, -83.0364, 43.6532, -79.3832);
    const back = calculateDistanceKm(43.6532, -79.3832, 42.3149, -83.0364);
    expect(back).toBeCloseTo(there, 9);
  });
});
