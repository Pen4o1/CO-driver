/** Column widths in points. Short keys stay narrow; prose wraps. */
export const GUIDE_COL_NARROW = 88;
export const GUIDE_COL_MID = 148;
export const GUIDE_COL_WIDE = 220;

export function columnWidths(
  headers: readonly string[],
  rows: readonly (readonly string[])[],
): number[] {
  return headers.map((header, index) => {
    const longest = rows.reduce(
      (max, row) => Math.max(max, (row[index] ?? '').trim().length),
      header.trim().length,
    );
    if (longest <= 14) return GUIDE_COL_NARROW;
    if (longest <= 32) return GUIDE_COL_MID;
    return GUIDE_COL_WIDE;
  });
}

/** Grow the last column so a short table fills the card instead of floating. */
export function fitColumnWidths(
  natural: readonly number[],
  viewport: number,
): number[] {
  const widths = [...natural];
  const sum = widths.reduce((total, width) => total + width, 0);
  const last = widths.length - 1;
  if (viewport <= 0 || sum >= viewport || last < 0) return widths;
  widths[last] = (widths[last] ?? 0) + (viewport - sum);
  return widths;
}
