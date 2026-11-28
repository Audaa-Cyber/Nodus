import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, "..");

// Exercise the production module while replacing external boundaries explicitly.
export function loadTypeScript(relative, dependencies = {}) {
  const cache = new Map();
  function load(filename) {
    if (cache.has(filename)) return cache.get(filename).exports;
    const testModule = { exports: {} };
    cache.set(filename, testModule);
    const compiled = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
      compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
    }).outputText;
    const localRequire = name => {
      if (Object.hasOwn(dependencies, name)) return dependencies[name];
      const local = name.startsWith("@/") ? path.join(root, "src", name.slice(2))
        : name.startsWith(".") ? path.resolve(path.dirname(filename), name) : null;
      if (local) {
        const resolved = [local, `${local}.ts`, `${local}.tsx`].find(file =>
          fs.existsSync(file) && fs.statSync(file).isFile());
        if (resolved && /\.tsx?$/.test(resolved)) return load(resolved);
      }
      return require(name);
    };
    new Function("require", "module", "exports", compiled)(localRequire, testModule, testModule.exports);
    return testModule.exports;
  }
  return load(path.resolve(root, relative));
}
