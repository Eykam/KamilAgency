import { z } from "zod"

export const choices = {
  auto: ["One vehicle", "Two vehicles", "Three or more vehicles"],
  home: ["Primary home", "Second or vacation home", "Landlord", "Vacant home"],
  bundle: ["Home and auto", "Condo and auto", "Renters and auto"],
  property: ["I own a condo", "I rent my home"],
}
export const lineNames = {
  auto: "Auto",
  home: "Homeowners",
  bundle: "Personal bundle",
  property: "Condo or renters",
}
export const speed = ["Within 7 days", "Within 30 days", "Later / researching"]
export const languages = { en: "English", es: "Español", ar: "العربية" }
export const quoteSchema = z
  .object({
    line: z.enum(["auto", "home", "bundle", "property"]),
    detail: z.number().int().min(0).max(4),
    timing: z.number().int().min(0).max(2),
    lang: z.enum(["en", "es", "ar"]),
    zip: z.string().regex(/^\d{5}$/),
    by: z.enum(["email", "phone"]),
    compare: z.boolean().default(false),
    permission: z.literal(true),
    uploadLink: z.boolean().default(false),
    renewal: z
      .string()
      .regex(/^20\d\d-(0[1-9]|1[0-2])$/)
      .optional(),
    carrier: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .regex(/^[^\r\n]+$/)
      .optional(),
  })
  .refine((q) => q.detail < choices[q.line].length)
export type RequestDetails = z.infer<typeof quoteSchema>
export function quoteSummary(q: RequestDetails) {
  const priority = ["Urgent", "Soon", "Planning"][q.timing]
  return {
    personalQuote: true,
    insuranceType: lineNames[q.line],
    priority,
    message: [
      "Coverage: " + choices[q.line][q.detail],
      "ZIP: " + q.zip,
      ...(q.compare && q.line !== "bundle"
        ? ["Also requested a bundle comparison."]
        : []),
      "Start: " + speed[q.timing],
      ...(q.carrier ? ["Current carrier: " + q.carrier] : []),
      ...(q.renewal ? ["Renewal month: " + q.renewal] : []),
      ...(q.uploadLink
        ? ["Action requested: Arrange a private declarations upload link."]
        : []),
      "Requested contact: " + q.by + " · " + languages[q.lang],
      "Requested a response about this quote only.",
    ].join("\n"),
  }
}
