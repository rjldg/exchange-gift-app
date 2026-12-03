import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FullscreenButton, isFullscreenSupported, toggleFullscreen } from './fullscreen';

type FakeDoc = {
  fullscreenEnabled?: boolean;
  fullscreenElement?: Element | null;
  documentElement: { requestFullscreen?: () => Promise<void> };
  exitFullscreen?: () => Promise<void>;
};
const asDoc = (d: FakeDoc) => d as unknown as Document;

function stubFullscreenSupport() {
  const request = vi.fn(async () => {});
  Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: true });
  document.documentElement.requestFullscreen = request;
  return request;
}

function removeFullscreenStubs() {
  delete (document as { fullscreenEnabled?: boolean }).fullscreenEnabled;
  delete (document.documentElement as { requestFullscreen?: unknown }).requestFullscreen;
}

describe('fullscreen', () => {
  afterEach(removeFullscreenStubs);

  it('support detection', () => {
    const request = async () => {};
    expect(isFullscreenSupported(asDoc({ fullscreenEnabled: false, documentElement: { requestFullscreen: request } }))).toBe(false);
    expect(isFullscreenSupported(asDoc({ fullscreenEnabled: true, documentElement: {} }))).toBe(false);
    expect(isFullscreenSupported(asDoc({ fullscreenEnabled: true, documentElement: { requestFullscreen: request } }))).toBe(true);
  });

  it('toggle enters and exits', async () => {
    const requestFullscreen = vi.fn(async () => {});
    const exitFullscreen = vi.fn(async () => {});
    await toggleFullscreen(asDoc({ fullscreenElement: null, documentElement: { requestFullscreen }, exitFullscreen }));
    expect(requestFullscreen).toHaveBeenCalledTimes(1);
    await toggleFullscreen(
      asDoc({ fullscreenElement: document.body, documentElement: { requestFullscreen }, exitFullscreen }),
    );
    expect(exitFullscreen).toHaveBeenCalledTimes(1);
  });

  it('a refused request does not throw', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const refuse = vi.fn(async () => {
      throw new Error('not allowed');
    });
    await expect(toggleFullscreen(asDoc({ fullscreenElement: null, documentElement: { requestFullscreen: refuse } }))).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('button hidden when unsupported', () => {
    render(<FullscreenButton />);
    expect(screen.queryByRole('button', { name: 'Full screen' })).not.toBeInTheDocument();
  });

  it('button shown when supported', async () => {
    const user = userEvent.setup();
    const request = stubFullscreenSupport();
    render(<FullscreenButton />);
    await user.click(screen.getByRole('button', { name: 'Full screen' }));
    expect(request).toHaveBeenCalledTimes(1);
  });
});
