declare module "pg" {
  interface Connection {
    query<T>(sql: string, values?: unknown[]): Promise<{ rows: T[] }>;
    release(): void;
  }
  export class Pool {
    constructor(options: {
      connectionString: string;
      max: number;
      connectionTimeoutMillis: number;
    });
    query<T>(sql: string, values?: unknown[]): Promise<{ rows: T[] }>;
    connect(): Promise<Connection>;
    end(): Promise<void>;
  }
}
