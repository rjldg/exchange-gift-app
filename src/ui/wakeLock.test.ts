import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useWakeLock } from './wakeLock';

function fakeBrowser() {
  const sentinels: { released: boolean; release: ReturnType<typeof vi.fn> }[] = [];
  const request = vi.fn(async () => {
    const sentinel = {
      released: false,
      release: vi.fn(async () => {
        sentinel.released = true;
      }),
    };
    sentinels.push(sentinel);
    return sentinel;
  });
  const nav = { wakeLock: { request } } as unknown as Navigator;
  const doc = Object.assign(new EventTarget(), { visibilityState: 'visible' }) as unknown as Document;
  return { nav, doc, request, sentinels };
}

describe('useWakeLock', () => {
  it('wake lock held while active', async () => {
    const { nav, doc, request, sentinels } = fakeBrowser();
    const { rerender } = renderHook(({ active }) => useWakeLock(active, nav, doc), {
      initialProps: { active: true },
    });
    await waitFor(() => expect(request).toHaveBeenCalledWith('screen'));

    // The browser drops the lock when the tab is hidden; coming back asks again.
    sentinels[0].released = true;
    doc.dispatchEvent(new Event('visibilitychange'));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(2));

    rerender({ active: false });
    expect(sentinels[1].release).toHaveBeenCalled();
  });

  it('wake lock is optional', async () => {
    const doc = Object.assign(new EventTarget(), { visibilityState: 'visible' }) as unknown as Document;
    expect(() => renderHook(() => useWakeLock(true, {} as Navigator, doc))).not.toThrow();

    const refusing = { wakeLock: { request: vi.fn(async () => Promise.reject(new Error('denied'))) } } as unknown as Navigator;
    renderHook(() => useWakeLock(true, refusing, doc));
    await waitFor(() => expect(refusing.wakeLock.request).toHaveBeenCalled());
  });

  it('a request already on its way is not doubled up', async () => {
    const { nav, doc, request, sentinels } = fakeBrowser();
    const { rerender } = renderHook(({ active }) => useWakeLock(active, nav, doc), { initialProps: { active: true } });
    doc.dispatchEvent(new Event('visibilitychange'));
    await waitFor(() => expect(sentinels).toHaveLength(1));
    expect(request).toHaveBeenCalledTimes(1);
    rerender({ active: false });
    expect(sentinels[0].release).toHaveBeenCalled();
  });

  it('does nothing while inactive', () => {
    const { nav, doc, request } = fakeBrowser();
    renderHook(() => useWakeLock(false, nav, doc));
    expect(request).not.toHaveBeenCalled();
  });
});
