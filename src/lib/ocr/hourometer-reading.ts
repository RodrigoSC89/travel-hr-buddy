/**
 * Picks an hourometer reading from OCR text. Returns null when no plausible number
 * is found: the caller must then ask for manual entry (never invent a value).
 */
export function parseHourometerReading(text: string): number | null {
  const candidates = (text.match(/\d[\d.,\s]{0,12}\d|\d/g) ?? [])
    .map((raw) => raw.replace(/\s/g, ""))
    .map((raw) => {
      // "12.345,6" / "12,345.6" / "12345.6" / "12345"
      const lastSep = Math.max(raw.lastIndexOf(","), raw.lastIndexOf("."));
      const hasDecimal = lastSep > -1 && raw.length - lastSep - 1 === 1;
      const intPart = (hasDecimal ? raw.slice(0, lastSep) : raw).replace(/[.,]/g, "");
      const value = Number(hasDecimal ? `${intPart}.${raw.slice(lastSep + 1)}` : intPart);
      return { value, digits: intPart.length };
    })
    .filter((c) => Number.isFinite(c.value) && c.digits >= 2 && c.value < 1_000_000);
  if (!candidates.length) return null;
  candidates.sort((a, b) => b.digits - a.digits);
  return candidates[0].value;
}
