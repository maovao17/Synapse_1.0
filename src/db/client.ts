import "dotenv/config";
import path from "node:path";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../../generated/prisma/client.js";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is not configured");
}

const connectionString = databaseUrl.startsWith("file:")
  ? `file:${path.resolve(process.cwd(), databaseUrl.slice(5))}`
  : databaseUrl;

console.log("Using SQLite database:", connectionString);

const adapter = new PrismaBetterSqlite3({
  url: connectionString,
});

export const prisma = new PrismaClient({
  adapter,
});