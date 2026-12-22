declare const process: { env: Record<string, string | undefined>; argv: string[]; exit(code?: number): never };
declare const console: { log(...a: unknown[]): void; error(...a: unknown[]): void };
declare const fetch: import("../src").FetchLike;
declare module "node:fs" {
  export function writeFileSync(path: string, data: string): void;
}
