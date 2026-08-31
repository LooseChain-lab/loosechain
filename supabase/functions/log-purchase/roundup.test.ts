import { assertEquals, assertThrows } from "jsr:@std/assert";
import { calculateRoundUp } from "./roundup.ts";

Deno.test("standard round-up: $19.37 rounds to $20.00", () => {
  assertEquals(calculateRoundUp(1937, 100), 63);
});

Deno.test("standard round-up: $47.25 rounds to $48.00", () => {
  assertEquals(calculateRoundUp(4725, 100), 75);
});

Deno.test("exact amount needs no round-up: $20.00", () => {
  assertEquals(calculateRoundUp(2000, 100), 0);
});

Deno.test("one cent short: $19.99 rounds to $20.00", () => {
  assertEquals(calculateRoundUp(1999, 100), 1);
});

Deno.test("$5 round-up unit: $19.37 rounds to $20.00", () => {
  assertEquals(calculateRoundUp(1937, 500), 63);
});

Deno.test("$5 round-up unit: $22.00 rounds to $25.00", () => {
  assertEquals(calculateRoundUp(2200, 500), 300);
});

Deno.test("$10 round-up unit: $47.25 rounds to $50.00", () => {
  assertEquals(calculateRoundUp(4725, 1000), 275);
});

Deno.test("rejects zero amount", () => {
  assertThrows(() => calculateRoundUp(0, 100));
});

Deno.test("rejects negative amount", () => {
  assertThrows(() => calculateRoundUp(-500, 100));
});

Deno.test("rejects non-integer amount (would indicate a float slipped through)", () => {
  assertThrows(() => calculateRoundUp(19.5, 100));
});