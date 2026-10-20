import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

async function lifecycleLocale(language) {
  const url = new URL(`../../i18n/locales/${language}.json`, import.meta.url);
  const locale = JSON.parse(await readFile(url, "utf8"));
  return locale.applicationLifecycle;
}

function keys(value, prefix = "") {
  return Object.entries(value ?? {}).flatMap(([key, child]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return child && typeof child === "object" && !Array.isArray(child)
      ? keys(child, path)
      : [path];
  });
}

test("application lifecycle locale keys stay in AZ/EN/RU parity", async () => {
  const [az, en, ru] = await Promise.all([
    lifecycleLocale("az"),
    lifecycleLocale("en"),
    lifecycleLocale("ru"),
  ]);
  assert.ok(az);
  assert.deepEqual(keys(en).sort(), keys(az).sort());
  assert.deepEqual(keys(ru).sort(), keys(az).sort());
});
