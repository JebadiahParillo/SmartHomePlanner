/** Key handling for the dropdown list, kept apart from the screen so it can be tested. */

/** Where the highlight goes for a key press, or null when the key does not move it. */
export function moveIndex(key: string, current: number, count: number): number | null {
  if (count <= 0) return null;
  if (key === "ArrowDown") return Math.min(count - 1, current + 1);
  if (key === "ArrowUp") return Math.max(0, current - 1);
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
}

/** The next label that starts with what was typed. One repeated letter cycles through labels starting with it. */
export function typeAhead(labels: string[], typed: string, current: number): number | null {
  const q = typed.toLowerCase();
  if (!q) return null;
  const repeated = q.length > 1 && [...q].every((c) => c === q[0]);
  const prefix = repeated ? q[0]! : q;
  const n = labels.length;
  for (let step = repeated || q.length === 1 ? 1 : 0; step <= n; step++) {
    const i = (current + step) % n;
    if (labels[i]!.toLowerCase().startsWith(prefix)) return i;
  }
  return null;
}
