/**
 * Converts a decimal USDC amount into 6-decimal base units.
 *
 * Pure and browser-safe: callers that need stricter validation should gate the
 * input first (see circleUsdcToBaseUnits), while callers that previously threw
 * should wrap the null result (see usdcToBaseUnits in live-payment-flow).
 */
export function parseUsdcToBaseUnits(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const [whole, fraction = ""] = value.split(".");
  if (!/^\d+$/.test(whole) || !/^\d{0,6}$/.test(fraction)) return null;
  return (BigInt(whole) * 1_000_000n + BigInt(fraction.padEnd(6, "0"))).toString();
}
