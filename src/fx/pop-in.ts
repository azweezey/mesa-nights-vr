// 31. Pop-in (from the Effects Lab library): overshoot scale curve, used for the stage build.
export function popScale(t: number) { const p = Math.max(0, Math.min(1, t)) - 1; return 1 + 2.70158 * p ** 3 + 1.70158 * p ** 2; }
