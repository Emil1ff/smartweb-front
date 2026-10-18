import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { cwd } from "node:process";
import test from "node:test";

const sourceRoot = join(cwd(), "src");

function runtimeSourceFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return runtimeSourceFiles(path);
    if (!entry.isFile() || !/\.(?:js|jsx|json)$/.test(entry.name)) return [];
    if (/\.(?:test|spec)\.(?:js|jsx)$/.test(entry.name)) return [];
    return [path];
  });
}

test("keeps the retired SmartCare vertical out of frontend runtime source", () => {
  const offenders = runtimeSourceFiles(sourceRoot)
    .map((path) => ({
      path: relative(sourceRoot, path).replaceAll("\\", "/"),
      content: readFileSync(path, "utf8"),
    }))
    .filter(
      ({ path, content }) =>
        /(^|\/)smart-?care(\/|$)/i.test(path) ||
        /SmartCareIdentityManager|services\/api\/smartCare|(?:['"`]|\/)smartcare(?:['"`/.])|smartCare\./i.test(
          content,
        ),
    )
    .map(({ path }) => path);

  assert.deepEqual(offenders, []);
});
