/**
 * Helpers shared by the pickers: rounding to a step, and the props that let
 * screen readers and arrow keys change a value.
 */
export const clampStep = (v: number, min: number, max: number, step: number) =>
  Math.max(min, Math.min(max, Math.round((v - min) / step) * step + min));

/** Props that make a view adjustable by screen readers and arrow keys. */
export function adjustable(label: string, valueText: string, value: number, min: number, max: number, step: number, set: (v: number) => void) {
  const nudge = (d: number) => set(clampStep(value + d, min, max, step));
  return {
    accessible: true,
    accessibilityRole: 'adjustable' as const,
    accessibilityLabel: label,
    accessibilityValue: { text: valueText },
    accessibilityActions: [{ name: 'increment' }, { name: 'decrement' }],
    onAccessibilityAction: (e: { nativeEvent: { actionName: string } }) => nudge(e.nativeEvent.actionName === 'increment' ? step : -step),
    focusable: true,
    tabIndex: 0 as const,
    'aria-valuemin': min,
    'aria-valuemax': max,
    'aria-valuenow': value,
    'aria-valuetext': valueText,
    ...({
      onKeyDown: (e: { key: string; preventDefault: () => void }) => {
        const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? step : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -step : 0;
        if (!d) return;
        e.preventDefault();
        nudge(d);
      },
    } as object),
  };
}
