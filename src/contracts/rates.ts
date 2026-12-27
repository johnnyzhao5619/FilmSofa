export const VOD_RATES = [.5, .75, 1, 1.25, 1.5, 1.75, 2] as const;
export type VodRate = typeof VOD_RATES[number];
