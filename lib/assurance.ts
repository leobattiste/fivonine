/** A failed or incomplete assurance lookup never authorizes a protected operation. */
export function assuranceSatisfied(
  data: { currentLevel?: string | null; nextLevel?: string | null } | null | undefined,
  error?: unknown,
) {
  return !error && Boolean(data &&
    (data.currentLevel === "aal1" || data.currentLevel === "aal2") &&
    (data.nextLevel === "aal1" || data.nextLevel === "aal2") &&
    (data.nextLevel !== "aal2" || data.currentLevel === "aal2"));
}
