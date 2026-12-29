import {
  assertBudgetFile,
  captureArtifact,
  type BudgetFile,
  type DiagnosticsArtifact,
} from "@solidjs/diagnostics";

/**
 * Capture one user-visible scenario with the dev diagnostic and attribution
 * channels open, then enforce its checked-in budget.
 *
 * Budgets guard structural diagnostics, wasted recomputes, and named
 * application scopes; avoid total re-run caps because framework-internal
 * effects move with timing. The artifact itself is the evidence: a failure
 * prints the offending diagnostics or re-runs, and `artifactToJSONL(artifact)`
 * can be printed for a deeper why-chain. The scenario name is the budget key in
 * the test file's co-located `<name>.budget.json` (load it with
 * `loadBudgetFile`), so an unbudgeted scenario fails loudly instead of being an
 * unchecked claim.
 *
 * Dev builds only: run this from a Vitest browser test (or a dev server).
 */
export const captureScenario = async (
  scenario: string,
  run: () => void | Promise<void>,
  budget: BudgetFile,
): Promise<DiagnosticsArtifact> => {
  const { artifact } = await captureArtifact(run, { scenario });

  assertBudgetFile(artifact, budget);

  return artifact;
};
