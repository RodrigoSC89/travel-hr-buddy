import { describe, expect, it } from "vitest";
import { parseHourometerReading } from "@/lib/ocr/hourometer-reading";

describe("parseHourometerReading", () => {
  it("extrai a leitura principal", () => {
    expect(parseHourometerReading("HOURS 012345.6 h")).toBe(12345.6);
    expect(parseHourometerReading("Horímetro: 8.432")).toBe(8432);
    expect(parseHourometerReading("12.345,6")).toBe(12345.6);
  });
  it("retorna null quando não há leitura plausível (nunca inventa)", () => {
    expect(parseHourometerReading("")).toBeNull();
    expect(parseHourometerReading("ABC x")).toBeNull();
    expect(parseHourometerReading("7")).toBeNull();
  });
});
