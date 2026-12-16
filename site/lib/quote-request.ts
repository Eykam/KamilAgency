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
  })
  .refine((q) => q.detail < choices[q.line].length)
export type RequestDetails = z.infer<typeof quoteSchema>
export function quoteSummary(q: RequestDetails) {
  const priority = ["Urgent", "Soon", "Planning"][q.timing]
  return {
    insuranceType: lineNames[q.line],
    priority,
    message: [
      "Coverage: " + choices[q.line][q.detail],
      "ZIP: " + q.zip,
      ...(q.compare && q.line !== "bundle"
        ? ["Also requested a bundle comparison."]
        : []),
      "Start: " + speed[q.timing],
      "Requested contact: " + q.by + " · " + languages[q.lang],
      "Requested a response about this quote only.",
    ].join("\n"),
  }
}
