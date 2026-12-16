import { timingSafeEqual } from "node:crypto"
import { NextResponse } from "next/server"
import { z } from "zod"
import { queueDb, reportSql, retryDue } from "@/lib/lead-delivery"

const json = (data: object, status = 200) =>
  NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  })
const tag = z
  .string()
  .max(64)
  .regex(/^[a-z0-9_. -]*$/i)
const money = z.number().min(0).max(999999999)
const schema = z.object({
  month: z.string().regex(/^20\d\d-(0[1-9]|1[012])$/),
  action: z.enum(["report", "retry", "results"]),
  results: z
    .object({
      source: tag,
      medium: tag,
      campaign: tag,
      spend: money,
      income: money,
      bound: z.number().int().min(0).max(1000000),
    })
    .optional(),
  id: z.string().uuid().optional(),
})

function allowed(req: Request, secret?: string) {
  if (!secret || secret.length < 32) return false
  const a = Buffer.from(req.headers.get("authorization") || "")
  const b = Buffer.from("Bearer " + secret)
  return a.length === b.length && timingSafeEqual(a, b)
}

// The scheduler token can drain due jobs only. It cannot read reports.
export async function GET(req: Request) {
  if (!allowed(req, process.env.LEAD_RETRY_SECRET))
    return json({ error: "Unauthorized" }, 401)
  try {
    const db = queueDb()
    if (db) return json({ attempted: await retryDue(db) })
  } catch {}
  return json({ error: "Queue unavailable" }, 503)
}
export async function POST(req: Request) {
  if (!allowed(req, process.env.LEAD_REPORT_SECRET))
    return json({ error: "Unauthorized" }, 401)
  const request = schema.safeParse(await req.json().catch(() => null))
  if (!request.success) return json({ error: "Invalid request" }, 400)
  const { action, results, id } = request.data
  const month = request.data.month + "-01"
  try {
    const db = queueDb()
    if (!db) return json({ error: "Storage unavailable" }, 503)
    if (action === "results") {
      if (!results) return json({ error: "Missing results" }, 400)
      const { source, medium, campaign, spend, income, bound } = results
      await db.unsafe(
        `INSERT INTO ka_campaign_results(month,source,medium,campaign,spend,income,bound)
   VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(month,source,medium,campaign)
   DO UPDATE SET spend=excluded.spend,income=excluded.income,bound=excluded.bound`,
        [month, source, medium, campaign, spend, income, bound]
      )
    }
    if (action === "retry") {
      if (id)
        await db.unsafe(
          "UPDATE ka_inquiries SET attempts=0,next_attempt=now() WHERE id=$1 AND attempts>=6 AND payload IS NOT NULL AND next_attempt<=now()",
          [id]
        )
      await retryDue(db)
    }
    const [rows, queue] = await Promise.all([
      db.unsafe(reportSql, [month]),
      db.unsafe(
        `SELECT id,received,attempts,next_attempt,priority FROM ka_inquiries WHERE payload IS NOT NULL ORDER BY next_attempt LIMIT 100`
      ),
    ])
    return json({ rows, queue })
  } catch {
    return json({ error: "Report unavailable" }, 503)
  }
}
