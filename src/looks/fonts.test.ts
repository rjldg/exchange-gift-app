import { describe, expect, it, vi } from 'vitest';
import { warmLookFonts } from './fonts';

describe('warmLookFonts', () => {
  it('fetches every look font up front, so switching looks needs no network', async () => {
    const load = vi.fn(async (_font: string) => [] as FontFace[]);
    await warmLookFonts({ load } as unknown as FontFaceSet);
    const requested = load.mock.calls.map((c) => c[0]);
    expect(requested).toEqual(
      expect.arrayContaining([
        'italic 900 1em "Playfair Display"',
        '500 1em "Fredoka"',
        '600 1em "Fredoka"',
        '700 1em "Fredoka"',
      ]),
    );
  });

  it('carries on when fonts cannot be loaded or the API is missing', async () => {
    const load = vi.fn(async () => {
      throw new Error('offline');
    });
    await expect(warmLookFonts({ load } as unknown as FontFaceSet)).resolves.toBeUndefined();
    await expect(warmLookFonts(undefined)).resolves.toBeUndefined();
  });
});
