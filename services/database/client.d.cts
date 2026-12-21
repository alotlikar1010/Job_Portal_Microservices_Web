type Rows = Promise<Record<string, any>[]>;
interface Sql {
  (parts: TemplateStringsArray, ...values: unknown[]): Rows;
  query(text: string, params?: unknown[]): Rows;
  end(): Promise<void>;
}
export function connect(connectionString?: string): Sql;
export const envPath: string;
