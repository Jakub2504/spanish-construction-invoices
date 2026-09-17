// @ts-check
import assert from "node:assert/strict";
import { join } from "node:path";
import { describe, test } from "node:test";
import {
  API_URL,
  cliCandidates,
  createEngine,
  isAtLeast,
  parseCliVersion,
  runProcess,
} from "../src/engine.mjs";

/**
 * A fake process runner that answers from a table keyed by "command first-argument".
 * Anything not in the table behaves like a program that is not installed.
 * @param {Record<string, { code: number, stdout?: string, stderr?: string }>} answers
 * @param {{ command: string, args: string[], input: string }[]} [calls]
 * @returns {import("../src/engine.mjs").Run}
 */
function fakeRun(answers, calls = []) {
  return async (command, args, input) => {
    calls.push({ command, args, input });
    const answer = answers[`${command} ${args[0]}`];
    if (!answer) {
      throw new Error(`spawn ${command} ENOENT`);
    }
    return { code: answer.code, stdout: answer.stdout ?? "", stderr: answer.stderr ?? "" };
  };
}

/** @type {import("../src/engine.mjs").Http} */
async function fakeApi(url, body) {
  if (url.endsWith("/")) {
    return { status: 200, text: '{"gobl":"Welcome","version":"v0.505.0"}' };
  }
  return {
    status: 200,
    text: JSON.stringify({ path: url.slice(API_URL.length), sent: JSON.parse(body ?? "null") }),
  };
}

describe("versions", () => {
  test("compares GOBL versions and reads both CLI version formats", () => {
    assert.equal(isAtLeast("v0.505.0", "v0.505.0"), true);
    assert.equal(isAtLeast("v0.507.1", "v0.505.0"), true);
    assert.equal(isAtLeast("v0.82.0", "v0.505.0"), false);
    assert.equal(isAtLeast("dev", "v0.505.0"), false);
    assert.equal(parseCliVersion('{"version":"v0.505.2","core":"v0.505.0"}'), "v0.505.0");
    assert.equal(parseCliVersion('{"version":"dev","gobl":"v0.82.0"}'), "v0.82.0");
  });
});

describe("cliCandidates", () => {
  test("tries GOBL_CLI first, then the PATH, then Go's bin folder", () => {
    assert.deepEqual(
      cliCandidates({ GOBL_CLI: "C:/tools/gobl.exe", GOPATH: "C:/go-work" }, "win32"),
      ["C:/tools/gobl.exe", "gobl", join("C:/go-work", "bin", "gobl.exe")],
    );
  });
});

describe("runProcess", () => {
  test("gives the exit code even when the program ends without reading its input", async () => {
    // Unread input used to raise an uncaught "write EOF" and stop the whole script (17 Sep 2026).
    const input = "x".repeat(8_000_000);
    const result = await runProcess(process.execPath, ["-e", "process.exit(3)"], input);
    assert.equal(result.code, 3);
  });
});

describe("createEngine", () => {
  test("uses a local CLI with a recent core and sends documents on stdin", async () => {
    /** @type {{ command: string, args: string[], input: string }[]} */
    const calls = [];
    const run = fakeRun(
      {
        "gobl version": { code: 0, stdout: '{"version":"v0.505.2","core":"v0.505.0"}' },
        "gobl build": { code: 0, stdout: '{"built":true}' },
        "gobl correct": { code: 0, stdout: '{"type":"credit-note"}' },
      },
      calls,
    );
    const engine = await createEngine({ env: {}, platform: "linux", run });
    assert.equal(engine.name, "cli");
    assert.equal(engine.version, "v0.505.0");
    assert.deepEqual(await engine.build({ a: 1 }), { built: true });
    assert.deepEqual(await engine.correct({ a: 1 }, { type: "credit-note" }), {
      type: "credit-note",
    });
    assert.deepEqual(calls.slice(1), [
      { command: "gobl", args: ["build", "-"], input: '{"a":1}' },
      { command: "gobl", args: ["correct", "-", "-d", '{"type":"credit-note"}'], input: '{"a":1}' },
    ]);
  });

  test("skips a CLI older than the minimum core and falls back to the API", async () => {
    /** @type {string[]} */
    const logged = [];
    const run = fakeRun({
      "gobl version": { code: 0, stdout: '{"version":"dev","gobl":"v0.82.0"}' },
    });
    const engine = await createEngine({
      env: {},
      platform: "linux",
      run,
      http: fakeApi,
      log: (line) => logged.push(line),
    });
    assert.equal(engine.name, "api");
    assert.equal(engine.version, "v0.505.0");
    assert.deepEqual(await engine.correct({ a: 1 }, { type: "credit-note" }), {
      path: "/correct",
      sent: { data: { a: 1 }, options: { type: "credit-note" } },
    });
    assert.deepEqual(logged, ["Skipping gobl: GOBL core v0.82.0 is older than v0.505.0."]);
  });

  test("reports failures with what the engine said", async () => {
    const run = fakeRun({
      "gobl version": { code: 0, stdout: '{"core":"v0.505.0"}' },
      "gobl build": { code: 1, stderr: "validation: code is required\n" },
    });
    const cli = await createEngine({ env: {}, platform: "linux", run });
    await assert.rejects(cli.build({}), /gobl build failed: validation: code is required/);

    /** @type {import("../src/engine.mjs").Http} */
    const rejecting = async (url, body) =>
      body === undefined ? fakeApi(url) : { status: 422, text: '{"key":"validation"}' };
    const api = await createEngine({
      env: {},
      platform: "linux",
      run: fakeRun({}),
      http: rejecting,
    });
    await assert.rejects(api.build({}), /GOBL API \/build answered 422/);
  });
});
