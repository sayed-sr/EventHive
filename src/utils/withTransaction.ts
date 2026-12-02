import type { PoolClient } from "pg";
import { pool } from "../config/db";

export const withTransaction = async <T>(
  fn: (client: PoolClient) => Promise<T>,

): Promise<T> => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } 
  
  
  catch (error)
   {
    await client.query("ROLLBACK").catch(() => undefined);
  throw error;

  } 
  
  
  finally 
  
  {
client.release();
  }
};