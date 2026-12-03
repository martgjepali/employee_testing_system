declare module "node:sqlite" {
  type Input = string | number | bigint | null | Uint8Array;
  type Row = Record<string, Input>;

  export class DatabaseSync {
    constructor(path: string);
    exec(sql: string): void;
    prepare(sql: string): {
      get(...values: Input[]): Row | undefined;
      all(...values: Input[]): Row[];
      run(...values: Input[]): { changes: number | bigint };
    };
  }
}
