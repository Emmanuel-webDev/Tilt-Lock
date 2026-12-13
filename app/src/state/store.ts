import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { requestLimitChange, resolveLimits } from '../core/limits';
import { DEFAULT_LIMITS } from '../core/types';
import type { Limits, PendingLimits, TiltEvent } from '../core/types';

interface State {
  hydrated: boolean;
  wallet: string | null;
  authToken: string | null;
  isSeeker: boolean;
  sgtPreview: boolean;
  demoMode: boolean;
  sampleData: boolean;
  demoTripped: boolean;
  onboarded: boolean;
  watched: string[];
  limits: Limits;
  pending: PendingLimits | null;
  lockoutUntil: number;
  overrideUntil: number;
  lastOverlayHeadline: string | null;
  events: TiltEvent[];
}

interface Actions {
  setSession: (wallet: string, authToken: string) => void;
  disconnect: () => void;
  setSeeker: (v: boolean) => void;
  setSgtPreview: (v: boolean) => void;
  enterDemo: () => void;
  setSampleData: (v: boolean) => void;
  setDemoTripped: (v: boolean) => void;
  setOnboarded: (v: boolean) => void;
  setWatched: (pkgs: string[]) => void;
  changeLimits: (requested: Limits) => void;
  settleLimits: () => void;
  setLockout: (until: number) => void;
  setOverride: (until: number) => void;
  setLastOverlayHeadline: (headline: string) => void;
  logEvent: (kind: TiltEvent['kind'], detail: string) => void;
}

const initial: Omit<State, 'hydrated'> = {
  wallet: null, authToken: null, isSeeker: false, sgtPreview: false,
  demoMode: false, sampleData: false, demoTripped: false, onboarded: false, watched: [],
  limits: DEFAULT_LIMITS, pending: null, lockoutUntil: 0, overrideUntil: 0, lastOverlayHeadline: null, events: [],
};

export const useStore = create<State & Actions>()(
  persist(
    (set, get) => ({
      ...initial,
      hydrated: false,
      setSession: (wallet, authToken) => set({ wallet, authToken, demoMode: false, sampleData: false, demoTripped: false }),
      disconnect: () => set({ ...initial, hydrated: true }),
      setSeeker: (isSeeker) => set({ isSeeker }),
      setSgtPreview: (sgtPreview) => set({ sgtPreview }),
      enterDemo: () => set({ demoMode: true, sampleData: false, wallet: null, authToken: null }),
      setSampleData: (sampleData) => set((s) => ({ sampleData, demoTripped: sampleData ? s.demoTripped : false })),
      setDemoTripped: (demoTripped) => set({ demoTripped }),
      setOnboarded: (onboarded) => set({ onboarded }),
      setWatched: (watched) => set({ watched }),
      changeLimits: (requested) => {
        const { limits, pending } = get();
        set(requestLimitChange({ limits, pending }, requested, Date.now()));
      },
      settleLimits: () => {
        const { limits, pending } = get();
        const next = resolveLimits({ limits, pending }, Date.now());
        if (next.limits !== limits || next.pending !== pending) set(next);
      },
      setLockout: (lockoutUntil) => set({ lockoutUntil }),
      setOverride: (overrideUntil) => set({ overrideUntil }),
      setLastOverlayHeadline: (lastOverlayHeadline) => set({ lastOverlayHeadline }),
      logEvent: (kind, detail) =>
        set((s) => ({ events: [{ id: `${Date.now()}-${kind}`, ts: Date.now(), kind, detail }, ...s.events].slice(0, 100) })),
    }),
    {
      name: 'tiltlock-state-v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => { const { hydrated: _h, ...rest } = s; return rest as unknown as State & Actions; },
      onRehydrateStorage: () => () => { useStore.setState({ hydrated: true }); },
    },
  ),
);

export const effectiveSeeker = (s: Pick<State, 'isSeeker' | 'sgtPreview'>) => s.isSeeker || s.sgtPreview;
