/* eslint-disable @typescript-eslint/no-require-imports -- Node CommonJS hook loads the existing TypeScript aggregation module. */
// Export display-ready data without publishing the private GenRank API response.
// Uses the project's existing TypeScript dependency; no network access or packages needed.
const fs = require("node:fs");
const Module = require("node:module");
const path = require("node:path");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
const resolveFilename = Module._resolveFilename;
Module._resolveFilename = function (request, parent, ...rest) {
  const resolvedRequest = request.startsWith("@/") ? path.join(root, request.slice(2)) : request;
  return resolveFilename.call(this, resolvedRequest, parent, ...rest);
};

require.extensions[".ts"] = (module, filename) => {
  const source = fs.readFileSync(filename, "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    fileName: filename,
  });
  module._compile(compiled.outputText, filename);
};

const { buildRoom06SnapshotFromLocalResponse } = require(path.join(root, "lib/server/genrankRoom06.ts"));
const snapshot = buildRoom06SnapshotFromLocalResponse();
if (snapshot.length !== 6) throw new Error(`Expected 6 room items, received ${snapshot.length}`);
if (process.argv.includes("--json")) {
  process.stdout.write(JSON.stringify(snapshot));
} else {
  fs.writeFileSync(path.join(root, "data/room-06-public-snapshot.json"), `${JSON.stringify(snapshot, null, 2)}\n`);
  console.log(`Exported ${snapshot.length} display fixtures without raw AI answer text.`);
}
