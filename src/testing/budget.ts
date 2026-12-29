import { parseBudgetFile, type BudgetFile } from "@solidjs/diagnostics";

/**
 * Validate a test file's co-located `<name>.budget.json`.
 *
 * Budgets are split per test file: a file carries only the scenarios it
 * captures, so reviewing a change touches one small JSON file, scenario names
 * stay scoped to that file, and adding tests does not grow a shared monolith.
 * `reactive-budgets.worker.test.tsx` enforces the pairing and keeps the entries in sync
 * with the `captureScenario` calls.
 *
 * Call once at module scope:
 *
 * ```ts
 * import budgetFile from "./task-actions.budget.json";
 *
 * const budget = loadBudgetFile(budgetFile);
 * ```
 */
export const loadBudgetFile = (contents: unknown): BudgetFile =>
  parseBudgetFile(JSON.stringify(contents));
