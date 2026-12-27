// Lets Node's own test runner load the app's TypeScript: "@/…" and "@briefready/engine" as in tsconfig.json,
// and imports written without a file ending. Used by `npm test`; not part of the app.
import { existsSync, statSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";

const app = new URL("./", import.meta.url);
const engine = new URL("../../packages/engine/src/index.ts", app);
const isFile = (url) => existsSync(url) && statSync(url).isFile();

registerHooks({
  resolve(name, context, next) {
    // Next.js uses this import to keep server code out of the browser; there is nothing to load here
    if (name === "server-only") return { url: "data:text/javascript,", shortCircuit: true };
    if (name === "@briefready/engine") return next(engine.href, context);
    const local = name.startsWith("@/") ? new URL(name.slice(2), app) : /^\.\.?\//.test(name) ? new URL(name, context.parentURL) : null;
    if (!local || local.pathname.includes("/node_modules/")) return next(name, context);
    const hit = [local.href, `${local.href}.ts`, `${local.href}/index.ts`].find((u) => isFile(fileURLToPath(u)));
    return next(hit ?? name, context);
  },
});
