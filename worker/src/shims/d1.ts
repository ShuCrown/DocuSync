/**
 * D1Database compatibility shim over Node's built-in node:sqlite.
 *
 * Matches the Cloudflare D1 API surface used by the worker:
 * prepare().bind().first/all/run(). Only the methods actually called in
 * worker/src are implemented — add more if the main branch introduces them.
 */

import { DatabaseSync, type StatementSync } from 'node:sqlite'
import fs from 'node:fs'
import path from 'node:path'

// ---------------------------------------------------------------------------
// Types matching the D1 API subset we use
// ---------------------------------------------------------------------------

interface D1Meta {
  served_by: string
  duration: number
  changes: number
  last_row_id: number
  rows_read: number
  rows_written: number
}

interface D1Result<T> {
  results: T[]
  success: boolean
  meta: D1Meta
}

interface D1ExecResult {
  count: number
  duration: number
}

// ---------------------------------------------------------------------------
// Prepared statement wrapper
// ---------------------------------------------------------------------------

class D1PreparedStatement {
  private boundParams: unknown[]

  constructor(
    private stmt: StatementSync,
    params: unknown[] = [],
  ) {
    this.boundParams = params
  }

  bind(...params: unknown[]): D1PreparedStatement {
    return new D1PreparedStatement(this.stmt, params)
  }

  async first<T extends Record<string, unknown> = Record<string, unknown>>(
    colName?: string,
  ): Promise<T | null> {
    const row = this.stmt.get(...(this.boundParams as never[])) as T | undefined
    if (!row) return null
    if (colName && colName in row) return row[colName] as unknown as T
    return row
  }

  async all<T extends Record<string, unknown> = Record<string, unknown>>(): Promise<D1Result<T>> {
    const rows = this.stmt.all(...(this.boundParams as never[])) as unknown as T[]
    return {
      results: rows,
      success: true,
      meta: this.emptyMeta(),
    }
  }

  runSync(): D1Result<never> {
    const info = this.stmt.run(...(this.boundParams as never[]))
    return {
      results: [],
      success: true,
      meta: {
        ...this.emptyMeta(),
        changes: Number(info.changes),
        last_row_id: Number(info.lastInsertRowid),
      },
    }
  }

  async run(): Promise<D1Result<never>> {
    return this.runSync()
  }

  private emptyMeta(): D1Meta {
    return {
      served_by: 'node-sqlite-shim',
      duration: 0,
      changes: 0,
      last_row_id: 0,
      rows_read: 0,
      rows_written: 0,
    }
  }
}

// ---------------------------------------------------------------------------
// Database wrapper
// ---------------------------------------------------------------------------

export class D1Shim {
  private db: DatabaseSync

  constructor(dbPath: string) {
    // Ensure parent directory exists
    const dir = path.dirname(dbPath)
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }

    this.db = new DatabaseSync(dbPath)
    this.db.exec('PRAGMA journal_mode = WAL')
    this.db.exec('PRAGMA foreign_keys = ON')
  }

  prepare(sql: string): D1PreparedStatement {
    const stmt = this.db.prepare(sql)
    return new D1PreparedStatement(stmt)
  }

  async batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
    const results: D1Result<T>[] = []
    this.db.exec('BEGIN')
    try {
      for (const stmt of statements) {
        results.push(stmt.runSync() as unknown as D1Result<T>)
      }
      this.db.exec('COMMIT')
    } catch (err) {
      this.db.exec('ROLLBACK')
      throw err
    }
    return results
  }

  async exec(sql: string): Promise<D1ExecResult> {
    this.db.exec(sql)
    return { count: 0, duration: 0 }
  }

  /** Initialize schema from a SQL file. Safe to call on every startup. */
  initSchema(schemaPath: string): void {
    if (!fs.existsSync(schemaPath)) {
      console.warn(`[d1-shim] Schema file not found: ${schemaPath}`)
      return
    }
    const sql = fs.readFileSync(schemaPath, 'utf-8')
    this.db.exec(sql)
    console.log(`[d1-shim] Schema initialized from ${schemaPath}`)
  }

  close(): void {
    this.db.close()
  }
}
