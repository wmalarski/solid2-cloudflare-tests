import * as v from "valibot";

const START_SEED_STORAGE_PREFIX = "startSeed";

const startSeedsSchema = v.pipe(v.string(), v.parseJson(), v.array(v.pipe(v.number(), v.finite())));

const storageKey = (scope: string) => `${START_SEED_STORAGE_PREFIX}:${scope}`;

const readStoredStartSeeds = (scope: string): number[] | null => {
  if (typeof localStorage === "undefined") {
    return null;
  }

  const parsed = v.safeParse(startSeedsSchema, localStorage.getItem(storageKey(scope)));

  return parsed.success && parsed.output.length > 0 ? parsed.output : null;
};

export const writeStartSeeds = (scope: string, seeds: number[]) => {
  if (typeof localStorage !== "undefined") {
    localStorage.setItem(storageKey(scope), JSON.stringify(seeds));
  }
};

/**
 * Random ordering seeds, one per page, persisted per column so a reload keeps
 * the same order. Without stored seeds, generate the first page's seed and
 * save it for the next visit.
 */
export const createStartSeeds = (scope: string): number[] => {
  const stored = readStoredStartSeeds(scope);

  if (stored !== null) {
    return stored;
  }

  const seeds = [Math.random()];
  writeStartSeeds(scope, seeds);

  return seeds;
};
