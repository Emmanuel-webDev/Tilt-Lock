import type { TiltMetrics } from './types.ts';

export interface SampleFlags {
  demoMode: boolean;
  sampleData: boolean;
  demoTripped?: boolean;
}

/** True when a connected real wallet returned metrics with zero trading activity. */
export function isEmptyWalletMetrics(metrics: TiltMetrics | null, tradesCount: number): boolean {
  if (!metrics) return false;
  return (
    metrics.closedTrades24h === 0 &&
    metrics.tradesLast60m === 0 &&
    metrics.unpricedSells24h === 0 &&
    tradesCount === 0
  );
}

/** True whenever sample data should be displayed (either full Demo Mode or Sample Data overlay on a connected wallet). */
export function shouldUseSampleData(flags: Pick<SampleFlags, 'demoMode' | 'sampleData'>): boolean {
  return flags.demoMode || flags.sampleData;
}

/** Simulate tilt works in both Demo Mode and Sample Data mode while keeping the wallet connected in Sample Data mode. */
export function shouldForceTripped(flags: SampleFlags): boolean {
  return shouldUseSampleData(flags) && Boolean(flags.demoTripped);
}

/** Clear banner text whenever sample data is shown. */
export function sampleBannerText(flags: Pick<SampleFlags, 'demoMode' | 'sampleData'>): string | null {
  if (flags.demoMode) return 'Demo mode: sample trades, no real wallet or transactions.';
  if (flags.sampleData) return 'Sample data: showing sample trades while your wallet stays connected.';
  return null;
}
