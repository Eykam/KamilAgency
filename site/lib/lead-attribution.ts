import { areas } from "@/config/local-quotes"

// Record only campaign labels and a known page category. Never store raw URLs,
// contact details, search terms or advertising click identifiers here.
export type Touch = {
  source: string
  medium: string
  campaign: string
  landing: string
}
export type Attribution = { first: Touch; last: Touch }
const key = "ka:campaign:v1"
const label = (value: string | null) =>
  value && /^[a-z0-9][a-z0-9_. -]{0,63}$/i.test(value) && !/\d{7}/.test(value)
    ? value.toLowerCase()
    : ""

export function captureTouch(
  url: URL,
  referrer: string,
  previous?: Attribution
): Attribution {
  const params = url.searchParams
  const google =
    params.has("gclid") || params.has("wbraid") || params.has("gbraid")
  const meta = params.has("fbclid")
  let ref = ""
  let maps = false
  try {
    const from = new URL(referrer)
    const host = from.hostname.toLowerCase()
    maps =
      host === "maps.google.com" ||
      host === "maps.app.goo.gl" ||
      ((host === "www.google.com" || host === "google.com") &&
        /^\/maps(?:\/|$)/.test(from.pathname))
    if (host !== url.hostname && !/(^|\.)kamilagency\.com$/.test(host)) {
      ref =
        ["google", "bing", "facebook", "instagram", "linkedin", "yahoo"].find(
          (name) => host === name + ".com" || host.endsWith("." + name + ".com")
        ) || "referral"
    }
  } catch {
    /* direct visit */
  }
  const campaign = label(params.get("utm_campaign"))
  const source =
    label(params.get("utm_source")) ||
    (google ? "google" : meta ? "facebook" : "")
  const medium = label(params.get("utm_medium"))
  if (previous && !source && !campaign && !medium) return previous
  const local = areas.find((a) => url.pathname === "/insurance/" + a.slug)?.slug
  const path = url.pathname.split("/")[1]
  const landing =
    local ||
    (!path
      ? "homepage"
      : [
          "quote",
          "ar",
          "business-insurance",
          "auto-insurance",
          "home-insurance",
          "contact-us",
          "blog",
          "services",
          "insurance",
        ].includes(path)
      ? path
      : "other")
  const touch = {
    source:
      source || (maps ? "google" : ref) || (campaign ? "campaign" : "direct"),
    medium:
      medium ||
      (google
        ? "cpc"
        : meta
        ? "social"
        : maps
        ? "maps"
        : ["google", "bing", "yahoo"].includes(ref)
        ? "organic"
        : ref
        ? "referral"
        : "unspecified"),
    campaign: campaign || local || "",
    landing,
  }
  return { first: previous?.first || touch, last: touch }
}

export function visitAttribution() {
  let previous: Attribution | undefined
  try {
    const stored = JSON.parse(sessionStorage.getItem(key) || "null")
    if (stored?.first?.source && stored?.last?.source) previous = stored
  } catch {
    /* Storage can be disabled. */
  }
  const attribution = captureTouch(
    new URL(window.location.href),
    document.referrer,
    previous
  )
  try {
    sessionStorage.setItem(key, JSON.stringify(attribution))
  } catch {}
  return attribution
}
