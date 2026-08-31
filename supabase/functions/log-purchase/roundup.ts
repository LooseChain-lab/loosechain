export function calculateRoundUp(amountCents: number, unitCents: number): number {
  if (!Number.isInteger(amountCents) || amountCents <= 0) {
    throw new Error("Invalid purchase amount");
  }
  if (!Number.isInteger(unitCents) || unitCents <= 0) {
    throw new Error("Invalid round-up unit");
  }

  const remainder = amountCents % unitCents;
  return remainder === 0 ? 0 : unitCents - remainder;
}