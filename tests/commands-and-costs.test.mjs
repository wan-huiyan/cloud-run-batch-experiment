/** Checks the gcloud flag on `jobs execute` and recomputes both cost tables. */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FILES = ["plugins/cloud-run-batch-experiment/SKILL.md", "README.md"];
// europe-west2 list prices for Cloud Run jobs, per second; 60 s minimum per task.
const VCPU = 0.0000216;
const GIB = 0.0000024;

describe("commands", () => {
  it("`gcloud run jobs execute` uses --update-env-vars, not --set-env-vars", () => {
    const text = readFileSync(resolve(ROOT, FILES[0]), "utf-8");
    const commands = text.match(/gcloud run jobs execute[^\n]*(?:\\\n[^\n]*)*/g);
    assert.ok(commands?.length);
    for (const command of commands) assert.doesNotMatch(command, /--set-env-vars/);
  });
});

describe("cost tables", () => {
  for (const file of FILES) {
    it(`${file} matches the list prices`, () => {
      const text = readFileSync(resolve(ROOT, file), "utf-8");
      const rows = [...text.matchAll(/\| (\d) vCPU, (\d)GB \| ~(\d+) (min|sec)[^|]*\| (\d+) \| ~\$([\d.]+) \|/g)];
      assert.equal(rows.length, 4);
      for (const [row, cpu, gib, time, unit, tasks, cost] of rows) {
        const seconds = Math.max(unit === "min" ? time * 60 : Number(time), 60);
        const want = tasks * seconds * (cpu * VCPU + gib * GIB);
        assert.ok(Math.abs(want - cost) < 0.006, `${row} should be about $${want.toFixed(2)}`);
      }
    });
  }
});
