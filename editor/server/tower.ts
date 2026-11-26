// Run log hooks. Empty in this version: requests.ts calls them when a Claude run starts and ends, and they do nothing.
// To keep your own log of Claude runs, write it here (claimRun returns an id that closeRun gets back).
export type RunInfo = {id: string; kind: string; description: string; items?: {kind: string}[]};
export const claimRun = (_project: string, _r: RunInfo): string => '';
export const closeRun = (_project: string, _r: RunInfo, _claim: string, _result: {ok: boolean; text: string; minutes: number}) => undefined;
