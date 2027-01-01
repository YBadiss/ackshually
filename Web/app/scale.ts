/** The top of the scale: an even number of `unit`s (1, or 0.01 for dollars) whose half is round too. */
export function scaleTop(max: number, unit = 1): number {
  for (let ten = unit; ; ten *= 10) for (const n of [2, 4, 10]) if (n * ten >= max) return n * ten
}
