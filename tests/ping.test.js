import { describe, it, expect } from 'vitest';
import { ping } from '../src/logic/ping.js';

describe('grunnmur', () => {
  it('ping svarer', () => {
    expect(ping()).toBe('grunnmuren virker');
  });
});
