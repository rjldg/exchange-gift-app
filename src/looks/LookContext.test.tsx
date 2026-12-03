import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, it, expect } from 'vitest';
import { LookProvider, useLook } from './LookContext';

describe('LookContext', () => {
  it('hands the chosen look to components', () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <LookProvider look="winter">{children}</LookProvider>
    );
    expect(renderHook(() => useLook(), { wrapper }).result.current.name).toBe('Winter Night Lights');
  });

  it('falls back to Game Show Stage without a provider', () => {
    expect(renderHook(() => useLook()).result.current.name).toBe('Game Show Stage');
  });
});
