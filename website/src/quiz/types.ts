/** What the server sends back: free for everyone, paid after checkout. */
export interface FreeResult {
  age: number;
  sex: 'female' | 'male';
  country: string;
  lifeExpectancy: { p10: number; p50: number; p90: number };
  national: number;
  deaths: number[];
  teaser: { topGain: number; changes: number; causes: number; gains: number[]; causeShares: number[] };
}

export interface PaidResult {
  levers: { factor: string; from: string; to: string; grade: string; gain: { p10: number; p50: number; p90: number } }[];
  causes: { cause: string; p10: number; p50: number; p90: number }[];
}
