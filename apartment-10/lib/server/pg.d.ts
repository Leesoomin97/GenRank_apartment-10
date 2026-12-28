declare module "pg" {
  type QueryResult<Row> = { rows: Row[] };
  type ClientOptions = {
    connectionString: string;
    connectionTimeoutMillis?: number;
    query_timeout?: number;
    ssl?: { rejectUnauthorized: boolean; ca?: string };
  };

  class Client {
    constructor(options: ClientOptions);
    connect(): Promise<void>;
    query<Row = Record<string, unknown>>(text: string, values?: unknown[]): Promise<QueryResult<Row>>;
    end(): Promise<void>;
  }

  const pg: { Client: typeof Client };
  export default pg;
}
