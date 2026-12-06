export const SEAT_PURCHASE_MODE = { STANDARD: 'STANDARD', TIER: 'TIER', REPLACE: 'REPLACE' } as const
export type SeatPurchaseMode = (typeof SEAT_PURCHASE_MODE)[keyof typeof SEAT_PURCHASE_MODE]
