import { createHash } from "node:crypto"
import { NextResponse } from "next/server"

import { z } from "zod"

import { capture } from "@/lib/lead-delivery"
import { quoteSchema, quoteSummary } from "@/lib/quote-request"
const tag = z
  .string()
  .max(64)
  .regex(/^[a-z0-9_. -]*$/i)
const touch = z.object({
  source: tag,
  medium: tag,
  campaign: tag,
  landing: tag,
})

const personalLines = new Set([
  "Auto Insurance",
  "Homeowners Insurance",
  "Condo Insurance",
  "Renters Insurance",
  "Landlord Insurance",
  "Vacant Home Insurance",
  "Umbrella Insurance",
  "Life Insurance",
])

const contactSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2)
      .max(100)
      .regex(/^[^\r\n]+$/),
    email: z
      .union([z.string().trim().email().max(254), z.literal("")])
      .optional()
      .default(""),
    phone: z.string().trim().max(40).optional().default(""),
    insuranceType: z
      .string()
      .trim()
      .min(2)
      .max(80)
      .optional()
      .default("General Inquiry"),
    message: z.string().trim().min(10).max(2000).optional(),
    quote: quoteSchema.optional(),
    attribution: z
      .object({ first: touch, last: touch })
      .optional()
      .catch(undefined),
    website: z.string().max(0).optional().default(""),
  })
  .refine(
    ({ email, phone, quote, message }) => {
      if (!quote) return Boolean(message && (email || phone))
      return quote.by === "email"
        ? Boolean(email && !phone)
        : !email &&
            /^[+()0-9 .-]+$/.test(phone) &&
            /^1?\d{10}$/.test(phone.replace(/\D/g, ""))
    },
    {
      message: "An email address or phone number is required.",
      path: ["phone"],
    }
  )

const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000
const RATE_LIMIT_MAX_REQUESTS = 5
const MAX_BODY_BYTES = 16_384
const rateLimitStore = new Map<string, number[]>()

function getClientKey(request: Request) {
  const forwardedFor = request.headers.get("x-forwarded-for")
  const address =
    forwardedFor?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"

  return createHash("sha256").update(address).digest("hex")
}

function isRateLimited(request: Request) {
  const now = Date.now()
  const key = getClientKey(request)
  if (rateLimitStore.size >= 5000) {
    for (const [ip, times] of Array.from(rateLimitStore))
      if (times[times.length - 1] < now - RATE_LIMIT_WINDOW_MS)
        rateLimitStore.delete(ip)
    if (rateLimitStore.size >= 5000 && !rateLimitStore.has(key)) return true
  }
  const recent = (rateLimitStore.get(key) || []).filter(
    (timestamp) => now - timestamp < RATE_LIMIT_WINDOW_MS
  )

  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    rateLimitStore.set(key, recent)
    return true
  }

  recent.push(now)
  rateLimitStore.set(key, recent)
  return false
}

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get("content-length") || 0)
  if (contentLength > MAX_BODY_BYTES) {
    return NextResponse.json(
      { error: "Form submission is too large." },
      { status: 413, headers: { "Cache-Control": "no-store" } }
    )
  }

  if (isRateLimited(request)) {
    return NextResponse.json(
      { error: "Too many requests. Please try again shortly." },
      {
        status: 429,
        headers: { "Cache-Control": "no-store", "Retry-After": "600" },
      }
    )
  }

  if (
    !request.headers
      .get("content-type")
      ?.toLowerCase()
      .startsWith("application/json")
  )
    return NextResponse.json({ error: "Expected JSON." }, { status: 415 })
  const text = await request.text()
  if (Buffer.byteLength(text) > MAX_BODY_BYTES)
    return NextResponse.json(
      { error: "Form submission is too large." },
      { status: 413 }
    )
  let payload: unknown
  try {
    payload = JSON.parse(text)
  } catch {
    payload = null
  }
  const parsed = contactSchema.safeParse(payload)

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid form submission." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    )
  }

  const token = process.env.POSTMARK_API_TOKEN
  const from = process.env.SMTP_FROM

  if ((!token || !from) && !process.env.LEAD_DATABASE_URL) {
    console.error("Contact form email configuration is missing.")
    return NextResponse.json(
      { error: "Email service unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    )
  }

  const { name, email, phone, attribution, quote, insuranceType, message } =
    parsed.data
  try {
    await capture({
      name,
      email,
      phone,
      attribution,
      ...(quote
        ? quoteSummary(quote)
        : {
            insuranceType,
            message: message!,
            priority: "Inquiry",
            personalQuote: personalLines.has(insuranceType),
          }),
    })
  } catch {
    return NextResponse.json(
      { error: "Unable to deliver your request." },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    )
  }

  return NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } }
  )
}
