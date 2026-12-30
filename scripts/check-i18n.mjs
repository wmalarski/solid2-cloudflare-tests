#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Runs `inlang check` with the files that import Paraglide messages as the
 * source scope. Narrowing `--source` avoids unrelated dynamic imports, timers
 * and re-exports elsewhere in `src` making the unused-message analysis
 * incomplete.
 */

const root = fileURLToPath(new URL("..", import.meta.url));
const srcDir = join(root, "src");
const sourceExtensions = /\.[cm]?[jt]sx?$/;
const messageImport = /["'][^"']*paraglide\/messages(?:\.js)?["']/;

const collectSourceFiles = async (dir) => {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    if (entry.name === "node_modules" || entry.name === "paraglide") {
      continue;
    }

    const path = join(dir, entry.name);

    if (entry.isDirectory()) {
      files.push(...(await collectSourceFiles(path)));
    } else if (sourceExtensions.test(entry.name)) {
      const contents = await readFile(path, "utf8");

      if (messageImport.test(contents)) {
        files.push(path);
      }
    }
  }

  return files;
};

const sourceFiles = (await collectSourceFiles(srcDir)).toSorted();
const inlangBin = join(
  root,
  "node_modules",
  ".bin",
  process.platform === "win32" ? "inlang.cmd" : "inlang",
);

const result = spawnSync(
  inlangBin,
  ["check", "--project", "./project.inlang", "--source", ...sourceFiles],
  { cwd: root, stdio: "inherit" },
);

if (result.error) {
  throw result.error;
}

process.exit(result.status ?? 1);
