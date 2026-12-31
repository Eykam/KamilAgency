import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
  randomUUID,
} from "node:crypto"
import postgres from "postgres"
import { ServerClient } from "postmark"
import { siteConfig } from "@/config/site"
import type { Attribution } from "./lead-attribution"

export type Inquiry = {
  name: string
  email: string
  phone: string
  message: string
  insuranceType: string
  priority: string
  personalQuote?: boolean
  attribution?: Attribution
}
type Sql = ReturnType<typeof postgres>
let sql: Sql | undefined
export function queueDb() {
  if (!process.env.LEAD_DATABASE_URL) return
  if (!/^[a-f0-9]{64}$/i.test(process.env.LEAD_ENCRYPTION_KEY || ""))
    throw Error("Queue unavailable")
  return (sql ??= postgres(process.env.LEAD_DATABASE_URL, {
    max: 2,
    idle_timeout: 10,
    connect_timeout: 5,
    prepare: false,
    ssl: "verify-full",
  }))
}

function key() {
  return Buffer.from(process.env.LEAD_ENCRYPTION_KEY!, "hex")
}
function encrypt(data: Inquiry, id: string) {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key(), iv)
  cipher.setAAD(Buffer.from(id))
  return Buffer.concat([
    iv,
    cipher.update(JSON.stringify(data), "utf8"),
    cipher.final(),
    cipher.getAuthTag(),
  ]).toString("base64")
}
function unseal(payload: string, id: string): Inquiry {
  const b = Buffer.from(payload, "base64"),
    dec = createDecipheriv("aes-256-gcm", key(), b.subarray(0, 12))
  dec.setAAD(Buffer.from(id))
  dec.setAuthTag(b.subarray(-16))
  return JSON.parse(
    Buffer.concat([dec.update(b.subarray(12, -16)), dec.final()]).toString()
  )
}
export async function sendInquiry(data: Inquiry, id: string) {
  const { email, name, insuranceType, phone, message, priority, attribution } =
    data
  const token = process.env.POSTMARK_API_TOKEN,
    from = process.env.SMTP_FROM
  if (!token || !from) throw Error("Email unavailable")
  const summary = (t: Attribution["last"]) =>
    [t.source, t.medium, t.campaign || "untagged", t.landing].join(" / ")
  const receipt = await new ServerClient(token, { timeout: 7 }).sendEmail({
    From: from,
    To: data.personalQuote
      ? siteConfig.contactEmail.replace(/^info@/, "mkamil@")
      : siteConfig.contactEmail,
    ...(email ? { ReplyTo: email } : {}),
    Subject: (
      "[" +
      priority +
      "] " +
      insuranceType +
      " website inquiry from " +
      name
    ).replace(/[\r\n]/g, " "),
    TextBody: [
      "Name: " + name,
      "Email: " + (email || "Not provided"),
      "Phone: " + (phone || "Not provided"),
      "Insurance type: " + insuranceType,
      "",
      message,
      "",
      "Request ID: " + id,
      ...(attribution
        ? [
            "First visit: " + summary(attribution.first),
            "Last visit: " + summary(attribution.last),
          ]
        : []),
    ].join("\n"),
  })
  if (receipt.ErrorCode !== 0) throw Error("Delivery declined")
}

// Send outside the transaction. A lease releases stuck jobs after two minutes.
// Repeated attempts carry the same request ID so the agency can reconcile them.
export async function deliver(db: Sql, id: string, send = sendInquiry) {
  const [job] = await db.unsafe(
    `UPDATE ka_inquiries SET attempts=attempts+1,next_attempt=now()+interval '2 minutes'
 WHERE id=$1 AND payload IS NOT NULL AND next_attempt<=now() AND attempts<6
 RETURNING payload,attempts`,
    [id]
  )
  if (!job) return
  try {
    await send(unseal(job.payload, id), id)
  } catch {
    await db.unsafe(
      `UPDATE ka_inquiries SET next_attempt=now()+make_interval(mins=>power(2,attempts)::int)
    WHERE id=$1 AND attempts=$2 AND payload IS NOT NULL`,
      [id, job.attempts]
    )
    return
  }
  await db.unsafe(
    "UPDATE ka_inquiries SET payload=NULL,sent=now(),next_attempt=NULL WHERE id=$1",
    [id]
  )
}
const localSalt = randomBytes(32)
const pending = new Map<string, { delivery: Promise<void>; until: number }>()
export async function capture(
  data: Inquiry,
  db = queueDb(),
  send = sendInquiry
) {
  const id = randomUUID()
  if (!db) {
    // Short double-click protection on a warm instance without persistent storage.
    const { attribution, ...body } = data
    const digest = createHmac("sha256", localSalt)
      .update(JSON.stringify(body))
      .digest("hex")
    const now = Date.now()
    for (const [k, value] of Array.from(pending))
      if (value.until <= now) pending.delete(k)
    const prior = pending.get(digest)
    if (prior) return prior.delivery
    const delivery = send(data, id).catch((err) => {
      pending.delete(digest)
      throw err
    })
    if (pending.size < 2000)
      pending.set(digest, { delivery, until: now + 120000 })
    return delivery
  }
  const { attribution, ...details } = data
  const fingerprint = createHmac("sha256", key())
    .update(
      JSON.stringify({
        ...details,
        name: data.name.toLowerCase(),
        email: data.email.toLowerCase(),
        phone: data.phone.replace(/\D/g, ""),
      })
    )
    .digest("hex")
  const saved = await db.begin(async (tx) => {
    await tx.unsafe("SELECT pg_advisory_xact_lock(hashtext($1))", [fingerprint])
    const [existing] = await tx.unsafe(
      "SELECT id FROM ka_inquiries WHERE fingerprint=$1 AND received>now()-interval '24 hours' LIMIT 1",
      [fingerprint]
    )
    if (existing) return existing.id as string
    await tx.unsafe(
      `INSERT INTO ka_inquiries(id,fingerprint,origin,priority,category,payload)
     VALUES($1,$2,$3::jsonb,$4,$5,$6)`,
      [
        id,
        fingerprint,
        JSON.stringify(attribution || {}),
        data.priority,
        data.insuranceType,
        encrypt(data, id),
      ]
    )
    return id
  })
  // The transaction committed. A failed immediate attempt stays queued.
  await deliver(db, saved, send).catch(() => undefined)
}

export async function retryDue(db: Sql) {
  const rows = await db.unsafe(
    "SELECT id FROM ka_inquiries WHERE next_attempt<=now() AND attempts<6 AND payload IS NOT NULL ORDER BY next_attempt LIMIT 4"
  )
  await Promise.all(rows.map((row) => deliver(db, row.id)))
  return rows.length
}
export const reportSql = `WITH cohort AS (
 SELECT coalesce(origin->'last'->>'source','unknown') source,coalesce(origin->'last'->>'medium','unspecified') medium,
 coalesce(origin->'last'->>'campaign','') campaign, priority,sent
 FROM ka_inquiries WHERE received >= ($1::date::timestamp AT TIME ZONE 'America/New_York')
 AND received < (($1::date+interval '1 month') AT TIME ZONE 'America/New_York')
), grouped AS (
 SELECT source,medium,campaign,count(*)::int leads,count(*) FILTER (WHERE priority='Urgent')::int urgent,
 count(sent)::int sent FROM cohort GROUP BY 1,2,3
)
SELECT g.*,coalesce(r.spend,0)::float spend,coalesce(r.income,0)::float income,coalesce(r.bound,0) bound
FROM grouped g LEFT JOIN (SELECT * FROM ka_campaign_results WHERE month=$1::date) r USING(source,medium,campaign)
ORDER BY leads DESC,source,medium,campaign`
