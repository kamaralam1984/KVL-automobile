/**
 * KVL AUTO STUDIO unit tests (no extra dependencies): TypeScript is compiled on the fly
 * with sucrase (already installed with Tailwind) and the "@/" alias is mapped to src/.
 * Run: npm run test:unit
 */
const path = require("path");
const fs = require("fs");
const Module = require("module");
require("sucrase/register");

const SRC = path.join(__dirname, "..", "..", "src");
const resolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  if (request.startsWith("@/")) request = path.join(SRC, request.slice(2));
  return resolve.call(this, request, ...rest);
};

let passed = 0, failed = 0;
global.test = (name, fn) => {
  try { fn(); passed++; console.log("  ✓ " + name); }
  catch (e) { failed++; console.log("  ✗ " + name + "\n    " + (e && e.message)); }
};
global.expect = (cond, msg) => { if (!cond) throw new Error(msg || "expectation failed"); };

for (const f of fs.readdirSync(__dirname).filter((n) => n.endsWith(".test.cjs")).sort()) {
  console.log(f);
  require(path.join(__dirname, f));
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
