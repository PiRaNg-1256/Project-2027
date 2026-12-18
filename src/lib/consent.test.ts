import { describe, expect, it } from 'vitest';
import { adMode } from './consent';

describe('adMode', () => {
  it('outside India follows age only', () => {
    expect(adMode(30, '', false)).toBe('personal');
    expect(adMode(16, 'personal', false)).toBe('basic');
    expect(adMode(0, '', false)).toBe('basic');
  });
  it('in India an adult gets only what they chose, and nothing before choosing', () => {
    expect(adMode(30, '', true)).toBe('off');
    expect(adMode(30, 'basic', true)).toBe('basic');
    expect(adMode(30, 'personal', true)).toBe('personal');
    expect(adMode(30, 'off', true)).toBe('off');
  });
  it('in India under-18s and unknown ages get no ads whatever is saved', () => {
    expect(adMode(17, 'personal', true)).toBe('off');
    expect(adMode(0, 'basic', true)).toBe('off');
  });
});
