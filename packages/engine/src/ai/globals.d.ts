// The engine is framework-free and compiles with no DOM or Node types; these two timers exist in every runtime we use.
declare function setTimeout(fn: () => void, ms: number): unknown;
declare function clearTimeout(handle: unknown): void;
