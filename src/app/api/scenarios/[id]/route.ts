import { NextRequest, NextResponse } from 'next/server';
import { getSql } from '@/lib/db';

const VALID_ID = /^[a-zA-Z0-9-]{4,36}$/;

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!VALID_ID.test(id)) {
    return NextResponse.json({ error: 'Invalid scenario ID.' }, { status: 400 });
  }

  const sql = getSql();
  if (!sql) {
    return NextResponse.json(
      { error: 'Database is not configured yet.', dbConfigured: false },
      { status: 503 }
    );
  }

  try {
    const rows = await sql`
      SELECT id, title, lines_json, summary_json, created_at
      FROM scenarios
      WHERE id = ${id}
      LIMIT 1
    `;

    if (rows.length === 0) {
      return NextResponse.json({ error: 'Scenario not found.' }, { status: 404 });
    }

    const row = rows[0];
    return NextResponse.json({
      id: row.id,
      title: row.title,
      lines: row.lines_json,
      summary: row.summary_json,
      createdAt: row.created_at,
    });
  } catch {
    return NextResponse.json(
      { error: 'Failed to load scenario from database.' },
      { status: 500 }
    );
  }
}