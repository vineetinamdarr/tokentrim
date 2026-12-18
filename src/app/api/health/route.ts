import { NextRequest, NextResponse } from 'next/server';
import { getSql } from '@/lib/db';

export async function GET(req: NextRequest) {
  const checkDb = req.nextUrl.searchParams.get('db') !== 'false';
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY);
  const dbConfigured = Boolean(process.env.DATABASE_URL);

  let dbConnected = false;
  if (checkDb && dbConfigured) {
    try {
      const sql = getSql();
      if (sql) {
        await sql`SELECT 1 AS ok`;
        dbConnected = true;
      }
    } catch {
      dbConnected = false;
    }
  }

  return NextResponse.json({
    status: 'ok',
    service: 'tokentrim',
    geminiConfigured,
    dbConfigured,
    dbConnected,
    timestamp: new Date().toISOString(),
  });
}