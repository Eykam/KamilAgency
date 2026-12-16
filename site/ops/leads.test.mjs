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
    expect(messages[0].TextBody).toContain("Renters and auto")
    expect(await send({ message: "Please call about my home." })).toBe(200)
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
