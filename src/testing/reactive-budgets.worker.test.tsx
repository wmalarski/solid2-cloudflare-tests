import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vite-plus/test";
import { loadBudgetFile } from "./budget";

/**
 * Guards the per-test-file split of reactive re-run budgets.
 *
 * A budget is a small `<name>.budget.json` next to the
 * `<name>.browser.test.tsx` or `<name>.worker.test.tsx` that captures its scenarios. Splitting keeps each change reviewable and stops the
 * shared file from growing with the suite; these checks stop the chunks from
 * drifting apart:
 *
 * - every budget file has a sibling test file,
 * - every test file that captures scenarios has a sibling budget file,
 * - each budget lists exactly the scenarios the test file captures.
 */

const srcDir = fileURLToPath(new URL("..", import.meta.url));
const selfFile = fileURLToPath(import.meta.url);

const BUDGET_SUFFIX = ".budget.json";
const TEST_SUFFIXES = [".browser.test.tsx", ".worker.test.tsx"];
const CAPTURE_CALL = "captureScenario(";
const SCENARIO_LITERAL = /captureScenario\(\s*["']([^"']+)["']/g;

const walk = async (dir: string): Promise<string[]> => {
  const entries = await readdir(dir, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    const path = join(dir, entry.name);
    files.push(...(entry.isDirectory() ? await walk(path) : [path]));
  }

  return files;
};

const relativePath = (file: string) => relative(srcDir, file);

const isTestFile = (file: string) => TEST_SUFFIXES.some((suffix) => file.endsWith(suffix));

const scenariosCapturedIn = (source: string) =>
  Array.from(source.matchAll(SCENARIO_LITERAL), (match) => match[1]);

describe("reactive budget files", () => {
  it("co-locates each budget file with its test file", async () => {
    const files = await walk(srcDir);
    const testFiles = new Set(files.filter(isTestFile));

    for (const budgetFile of files.filter((file) => file.endsWith(BUDGET_SUFFIX))) {
      const testFile = budgetFile.slice(0, -BUDGET_SUFFIX.length);

      expect(
        TEST_SUFFIXES.some((suffix) => testFiles.has(testFile + suffix)),
        `${relativePath(budgetFile)} has no sibling ${relativePath(testFile)}.browser.test.tsx or .worker.test.tsx`,
      ).toBe(true);
    }
  });

  it("gives every test file that captures scenarios a budget file", async () => {
    const files = await walk(srcDir);
    const budgetFiles = new Set(files.filter((file) => file.endsWith(BUDGET_SUFFIX)));

    for (const testFile of files.filter((file) => isTestFile(file) && file !== selfFile)) {
      const source = await readFile(testFile, "utf8");

      if (!source.includes(CAPTURE_CALL)) {
        continue;
      }

      const suffix = TEST_SUFFIXES.find((candidate) => testFile.endsWith(candidate))!;
      const budgetFile = testFile.slice(0, -suffix.length);

      expect(
        budgetFiles.has(budgetFile + BUDGET_SUFFIX),
        `${relativePath(testFile)} captures scenarios but has no ${relativePath(budgetFile)}.budget.json`,
      ).toBe(true);
    }
  });

  it("keeps each budget's scenarios in sync with its test file", async () => {
    const files = await walk(srcDir);
    const testFiles = new Set(files.filter(isTestFile));

    for (const budgetFile of files.filter((file) => file.endsWith(BUDGET_SUFFIX))) {
      const base = budgetFile.slice(0, -BUDGET_SUFFIX.length);
      const testFile = TEST_SUFFIXES.map((suffix) => base + suffix).find((file) =>
        testFiles.has(file),
      );

      if (testFile === undefined) {
        continue;
      }

      const budget = loadBudgetFile(JSON.parse(await readFile(budgetFile, "utf8")));
      const captured = scenariosCapturedIn(await readFile(testFile, "utf8"));

      expect(
        Object.keys(budget.scenarios).sort(),
        `${relativePath(budgetFile)} must list exactly the scenarios captured in ` +
          `${relativePath(testFile)} as string literals`,
      ).toEqual([...new Set(captured)].sort());
    }
  });
});
