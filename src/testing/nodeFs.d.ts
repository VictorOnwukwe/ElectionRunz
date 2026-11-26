// Tests that read source files (CSS layout guards) use node:fs; the project does not otherwise depend on Node types.
declare module 'node:fs' {
  export function readFileSync(path: URL | string, encoding: 'utf8'): string;
}
