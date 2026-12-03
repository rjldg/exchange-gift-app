import { createContext, useContext, type ReactNode } from 'react';
import { LOOKS, type Look, type LookId } from './looks';

// Defaults to Game Show Stage so screens rendered on their own (as in tests) look as they always did.
const LookContext = createContext<Look>(LOOKS.gameshow);

export function LookProvider({ look, children }: { look: LookId; children: ReactNode }) {
  return <LookContext.Provider value={LOOKS[look]}>{children}</LookContext.Provider>;
}

export function useLook(): Look {
  return useContext(LookContext);
}
