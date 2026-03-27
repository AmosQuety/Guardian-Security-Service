import { PrismaClient } from '@prisma/client';
import Database from 'better-sqlite3';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';

// Extract the filepath from the DATABASE_URL (remove the "file:" prefix)
const dbPath = process.env.DATABASE_URL?.replace('file:', '') || './database.sqlite';
const sqlite = new Database(dbPath);
const adapter = new PrismaBetterSqlite3(sqlite);

const prisma = new PrismaClient({ adapter });

export default prisma;
export { prisma };
