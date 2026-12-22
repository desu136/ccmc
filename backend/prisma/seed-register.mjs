import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const target = path.join(rootDir, "src", specifier.slice(2));
      for (const candidate of [target, `${target}.ts`, path.join(target, "index.ts")]) {
        if (existsSync(candidate)) {
          return nextResolve(pathToFileURL(candidate).href, context);
        }
      }
    }

    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      context.parentURL?.startsWith("file://")
    ) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const ext = path.extname(specifier);

      if (ext === ".js") {
        const tsTarget = path.resolve(parentDir, `${specifier.slice(0, -3)}.ts`);
        if (existsSync(tsTarget)) {
          return nextResolve(pathToFileURL(tsTarget).href, context);
        }
      } else if (!ext) {
        const target = path.resolve(parentDir, specifier);
        for (const candidate of [`${target}.ts`, path.join(target, "index.ts")]) {
          if (existsSync(candidate)) {
            return nextResolve(pathToFileURL(candidate).href, context);
          }
        }
      }
    }

    return nextResolve(specifier, context);
  },
});
