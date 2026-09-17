#!/usr/bin/env node
// @ts-check
import { main } from "../src/cli.mjs";

const result = main(process.argv.slice(2));
process.stdout.write(result.out);
process.stderr.write(result.err);
process.exitCode = result.code;
