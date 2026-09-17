// @ts-check
import { spawn } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";

export const API_URL = "https://gobl.dev/v0";

/** The oldest GOBL core that gives per-rate totals and VeriFactu extensions (checked 16 Sep 2026). */
export const MINIMUM_CORE = "v0.505.0";

/**
 * @typedef {object} Engine
 * @property {"cli" | "api"} name
 * @property {string} version the GOBL core version, for example "v0.505.0"
 * @property {(doc: object) => Promise<object>} build
 * @property {(doc: object, options: object) => Promise<object>} correct
 */

/**
 * @typedef {(command: string, args: string[], input: string) => Promise<{ code: number | null, stdout: string, stderr: string }>} Run
 * @typedef {(url: string, body?: string) => Promise<{ status: number, text: string }>} Http
 */

/** @type {Run} */
export function runProcess(command, args, input) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args);
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, stdout, stderr }));
    child.stdin.on("error", () => {
      // The program ended before reading all its input. Its exit code and stderr say why.
    });
    child.stdin.end(input);
  });
}

/** @type {Http} */
export async function httpRequest(url, body) {
  const init =
    body === undefined
      ? undefined
      : { method: "POST", headers: { "Content-Type": "application/json" }, body };
  const response = await fetch(url, init);
  return { status: response.status, text: await response.text() };
}

/**
 * @param {string} version such as "v0.505.0"
 * @returns {number[]} major, minor and patch, or an empty array
 */
function versionParts(version) {
  const match = /^v?(\d+)\.(\d+)\.(\d+)/.exec(version);
  return match ? match.slice(1).map(Number) : [];
}

/**
 * @param {string} version
 * @param {string} minimum
 * @returns {boolean} whether `version` is `minimum` or newer
 */
export function isAtLeast(version, minimum) {
  const have = versionParts(version);
  const need = versionParts(minimum);
  if (have.length !== 3 || need.length !== 3) {
    return false;
  }
  for (let i = 0; i < 3; i += 1) {
    if (have[i] !== need[i]) {
      return have[i] > need[i];
    }
  }
  return true;
}

/**
 * Reads the output of `gobl version`. The current CLI prints `core`; the deprecated one printed `gobl`.
 * @param {string} text
 * @returns {string}
 */
export function parseCliVersion(text) {
  const parsed = JSON.parse(text);
  return String(parsed.core ?? parsed.gobl ?? "");
}

/**
 * Where to look for the GOBL CLI, in order: GOBL_CLI, the PATH, then Go's bin folder.
 * @param {Record<string, string | undefined>} env
 * @param {string} platform
 * @returns {string[]}
 */
export function cliCandidates(env, platform) {
  /** @type {string[]} */
  const candidates = [];
  if (env.GOBL_CLI) {
    candidates.push(env.GOBL_CLI);
  }
  const executable = platform === "win32" ? "gobl.exe" : "gobl";
  candidates.push("gobl", join(env.GOPATH ?? join(homedir(), "go"), "bin", executable));
  return candidates;
}

/**
 * @param {string} cli
 * @param {string} version
 * @param {Run} run
 * @returns {Engine}
 */
function cliEngine(cli, version, run) {
  /**
   * @param {string[]} args
   * @param {object} doc
   */
  async function call(args, doc) {
    const result = await run(cli, args, JSON.stringify(doc));
    if (result.code !== 0) {
      throw new Error(`gobl ${args[0]} failed: ${result.stderr.trim()}`);
    }
    return JSON.parse(result.stdout);
  }
  return {
    name: "cli",
    version,
    build: (doc) => call(["build", "-"], doc),
    correct: (doc, options) => call(["correct", "-", "-d", JSON.stringify(options)], doc),
  };
}

/**
 * @param {string} base
 * @param {Http} http
 * @returns {Promise<Engine>}
 */
async function apiEngine(base, http) {
  /**
   * @param {string} path
   * @param {string} [body]
   */
  async function call(path, body) {
    const response = await http(`${base}${path}`, body);
    if (response.status !== 200) {
      throw new Error(
        `GOBL API ${path} answered ${response.status}: ${response.text.slice(0, 300)}`,
      );
    }
    return JSON.parse(response.text);
  }
  const about = await call("/");
  return {
    name: "api",
    version: String(about.version),
    build: (doc) => call("/build", JSON.stringify({ data: doc })),
    correct: (doc, options) => call("/correct", JSON.stringify({ data: doc, options })),
  };
}

/**
 * The first GOBL CLI that answers with a recent enough core, otherwise the public API.
 * @param {{ env?: Record<string, string | undefined>, platform?: string, run?: Run, http?: Http, log?: (line: string) => void }} [options]
 * @returns {Promise<Engine>}
 */
export async function createEngine({
  env = process.env,
  platform = process.platform,
  run = runProcess,
  http = httpRequest,
  log = console.warn,
} = {}) {
  for (const cli of cliCandidates(env, platform)) {
    try {
      const probe = await run(cli, ["version"], "");
      if (probe.code !== 0) {
        continue;
      }
      const version = parseCliVersion(probe.stdout);
      if (isAtLeast(version, MINIMUM_CORE)) {
        return cliEngine(cli, version, run);
      }
      log(`Skipping ${cli}: GOBL core ${version} is older than ${MINIMUM_CORE}.`);
    } catch {
      // Not installed here, or not a GOBL CLI: try the next place.
    }
  }
  return apiEngine(API_URL, http);
}
