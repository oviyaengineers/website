import assert from "node:assert/strict";
import { test } from "node:test";
import { readAllRows, readRowsByIds } from "@/lib/supabase/read-rows";

test("reads beyond PostgREST's first 1,000 rows", async () => {
  const records = Array.from({ length: 1251 }, (_, id) => ({ id }));
  const query = {
    range: async (from: number, to: number) => ({ data: records.slice(from, to + 1), error: null }),
  };
  assert.deepEqual(await readAllRows(query, "DC lines"), records);
});

test("fails the entire read when a later page fails", async () => {
  const query = {
    range: async (from: number) => from === 0
      ? { data: Array.from({ length: 500 }, (_, id) => ({ id })), error: null }
      : { data: null, error: { message: "Request timed out" } },
  };
  await assert.rejects(readAllRows(query, "Scrap lines"), /Scrap lines: Request timed out/);
});

test("batches ID lookups and keeps overlapping IDs from doubling the results", async () => {
  const ids = Array.from({ length: 241 }, (_, id) => String(id));
  const sizes: number[] = [];
  const query = (batch: string[]) => {
    sizes.push(batch.length);
    return { range: async () => ({ data: batch, error: null }) };
  };
  assert.deepEqual(await readRowsByIds([...ids, "17"], query, "Billing sources"), ids);
  assert.deepEqual(sizes, [100, 100, 41]);
});
