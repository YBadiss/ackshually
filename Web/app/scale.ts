/** The top of the scale: an even number whose half is round too. */
export function scaleTop(max: number): number {
  for (let ten = 1; ; ten *= 10) for (const n of [2, 4, 10]) if (n * ten >= max) return n * ten
}
