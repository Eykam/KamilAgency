"use client"

import { FormEvent } from "react"
import { useRouter } from "next/navigation"
import { ArrowRight } from "lucide-react"
import { trackAnalyticsEvent } from "@/lib/analytics"
import { visitAttribution } from "@/lib/lead-attribution"

const products = {
  auto: ["Auto", "auto"],
  home: ["Homeowners", "home"],
  bundle: ["Auto + home or renters", "bundle"],
  condo: ["Condo", "property", 0],
  renters: ["Renters", "property", 1],
  landlord: ["Landlord", "home", 2],
  vacant: ["Vacant home", "home", 3],
} as const

export function QuoteStart({
  product = "auto",
}: {
  product?: keyof typeof products
}) {
  const router = useRouter()
  function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const [, line, detail] =
      products[fields.get("coverage") as keyof typeof products]
    const visit = visitAttribution().last
    trackAnalyticsEvent("quote_start", {
      quote_type: line,
      link_location: visit.landing,
    })
    const params = new URLSearchParams({ line })
    if (detail !== undefined) params.set("detail", String(detail))
    // Only the tab opening the guided form can pick up this short-lived ZIP.
    try {
      sessionStorage.setItem(
        "ka:start",
        JSON.stringify({
          zip: fields.get("postal"),
          line,
          expires: Date.now() + 60000,
        })
      )
      params.set("start", "1")
    } catch {
      /* The guided form also accepts a ZIP directly. */
    }
    router.push("/quote/request?" + params.toString())
  }

  return (
    <form
      method="post"
      onSubmit={start}
      className="w-full rounded-2xl border bg-background p-4 text-left shadow-lg sm:p-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="min-w-0 flex-1 text-sm font-semibold">
          Coverage
          <select
            name="coverage"
            defaultValue={product}
            className="mt-1 h-12 w-full rounded-lg border bg-background px-3 text-base font-normal"
          >
            {Object.entries(products).map(([key, [label]]) => (
              <option value={key} key={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-semibold sm:w-32">
          ZIP code
          <input
            name="postal"
            required
            autoComplete="postal-code"
            inputMode="numeric"
            pattern="[0-9]{5}"
            maxLength={5}
            placeholder="5 digits"
            title="Enter a five-digit ZIP code"
            className="mt-1 h-12 w-full rounded-lg border bg-background px-3 text-base font-normal"
          />
        </label>
        <button
          type="submit"
          className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-blue-700 px-5 font-semibold text-white hover:bg-blue-800"
        >
          Start my quote <ArrowRight size={18} aria-hidden />
        </button>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">
        A Kamil Agency agent will review your request. Choose a call or email on
        the last step.
      </p>
    </form>
  )
}
