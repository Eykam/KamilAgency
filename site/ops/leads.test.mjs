// Run with bun test ops/leads.test.mjs from site. No customer data or real emails.
import { test, expect } from "bun:test"
import { captureTouch } from "../lib/lead-attribution"
import { quoteSchema, quoteSummary } from "../lib/quote-request"
import { POST as report } from "../app/api/lead-reports/route"
import { POST as contact } from "../app/api/contact/route"
import { ServerClient } from "postmark"
test("campaign attribution keeps first touch and strips unrecognized data", () => {
  const first = captureTouch(
    new URL("https://www.kamilagency.com/?gclid=abc&utm_campaign=Fall"),
    ""
  )
  const last = captureTouch(
    new URL(
      "https://www.kamilagency.com/quote/request?fbclid=private&utm_campaign=someone@example.test"
    ),
    "",
    first
  )
  expect(last.first.campaign).toBe("fall")
  expect(last.last.source).toBe("facebook")
  expect(JSON.stringify(last)).not.toMatch(/private|abc|example.test/)
  expect(
    captureTouch(new URL("https://www.kamilagency.com/contact-us"), "", last)
  ).toEqual(last)
})
const quote = {
  line: "bundle",
  detail: 2,
  timing: 0,
  zip: "20770",
  lang: "ar",
  by: "phone",
  permission: true,
}
test("coverage, language, and urgency are checked on the server", () => {
  expect(quoteSchema.safeParse({ ...quote, detail: 8 }).success).toBe(false)
  expect(quoteSummary(quote).priority).toBe("Urgent")
  expect(quoteSummary(quote).message).toContain("Renters and auto")
})
test("no anonymous access to reports", async () => {
  expect(
    (await report(new Request("https://fixture.test", { method: "POST" })))
      .status
  ).toBe(401)
})
test("guided and legacy contact requests, invalid consent, bot field and unavailable email", async () => {
  const original = ServerClient.prototype.sendEmail
  const vars = ["LEAD_DATABASE_URL", "SMTP_FROM", "POSTMARK_API_TOKEN"]
  const saved = vars.map((k) => process.env[k])
  delete process.env.LEAD_DATABASE_URL
  process.env.SMTP_FROM = "test@example.test"
  process.env.POSTMARK_API_TOKEN = "only-a-test"
  const messages = []
  ServerClient.prototype.sendEmail = async (input) => {
    messages.push(input)
    return { ErrorCode: 0 }
  }
  const send = async (body) =>
    (
      await contact(
        new Request("https://fixture.test/api/contact", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: "Test Person",
            phone: "3015550100",
            ...body,
          }),
        })
      )
    ).status
  try {
    expect(await send({ quote: { ...quote, permission: false } })).toBe(400)
    expect(await send({ quote, website: "spam" })).toBe(400)
    expect(await send({ quote })).toBe(200)
    expect(messages[0].To).toBe(["mkamil", "kamilagency.com"].join("@"))
    expect(messages[0].TextBody).toContain("Renters and auto")
    expect(await send({ message: "Please call about my home." })).toBe(200)
    expect(messages[1].To).toBe("info@kamilagency.com")
    ServerClient.prototype.sendEmail = async () => {
      throw Error("offline")
    }
    expect(await send({ quote, name: "Other Person" })).toBe(502)
    expect(messages.length).toBe(2)
  } finally {
    ServerClient.prototype.sendEmail = original
    vars.forEach((key, i) => {
      if (saved[i] === undefined) delete process.env[key]
      else process.env[key] = saved[i]
    })
  }
})

test("local searches, tagged Maps visits and internal navigation stay distinct", () => {
  const guide = new URL(
    "https://www.kamilagency.com/insurance/bethesda-md-home"
  )
  const search = captureTouch(guide, "https://www.google.com/")
  expect(search.first.medium).toBe("organic")
  expect(search.last.campaign).toBe("bethesda-md-home")
  const maps = captureTouch(guide, "https://maps.google.com/")
  expect(maps.last.medium).toBe("maps")
  const profile = captureTouch(
    new URL(
      guide + "?utm_source=google&utm_medium=maps&utm_campaign=business-profile"
    ),
    "",
    search
  )
  expect(profile.first).toEqual(search.first)
  expect(profile.last.medium).toBe("maps")
  expect(profile.last.campaign).toBe("business-profile")
  expect(
    captureTouch(
      new URL("https://www.kamilagency.com/quote/request"),
      "",
      profile
    )
  ).toEqual(profile)
})

test("personal routing and optional comparison requests never send customer mail", async () => {
  const old = ServerClient.prototype.sendEmail
  const keys = ["LEAD_DATABASE_URL", "POSTMARK_API_TOKEN", "SMTP_FROM"]
  const prior = keys.map((k) => process.env[k])
  const out = []
  ServerClient.prototype.sendEmail = async (data) => {
    out.push(data)
    return { ErrorCode: 0 }
  }
  try {
    delete process.env.LEAD_DATABASE_URL
    process.env.POSTMARK_API_TOKEN = "test-only"
    process.env.SMTP_FROM = "agency@example.test"
    const send = async (body) =>
      contact(
        new Request("https://fixture.test/api/contact", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Real-IP": "192.0.2.8",
          },
          body: JSON.stringify({
            name: "Test Applicant",
            email: "person@example.test",
            ...body,
          }),
        })
      )
    const q = {
      ...quote,
      by: "email",
      uploadLink: true,
      carrier: "Example Mutual",
      renewal: "2027-02",
    }
    expect((await send({ quote: { ...q, renewal: "2027-13" } })).status).toBe(
      400
    )
    expect((await send({ quote: q })).status).toBe(200)
    expect((await send({ quote: q })).status).toBe(200)
    expect(out).toHaveLength(1)
    expect(out[0].TextBody).toContain("Example Mutual")
    expect(out[0].TextBody).toContain("2027-02")
    expect(out[0].TextBody).toContain("private declarations upload link")
    expect(out[0].ReplyTo).toBe("person@example.test")
    const message = "Website inquiry fixture"
    await send({ message, insuranceType: "Homeowners Insurance" })
    await send({
      message,
      insuranceType: "Commercial Insurance",
      personalQuote: true,
    })
    expect(out.map((m) => m.To.split("@")[0])).toEqual([
      "mkamil",
      "mkamil",
      "info",
    ])
  } finally {
    ServerClient.prototype.sendEmail = old
    keys.forEach((k, i) => {
      if (prior[i] === undefined) delete process.env[k]
      else process.env[k] = prior[i]
    })
  }
})
