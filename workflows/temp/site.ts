import { SiteConfig, Hours } from "../site/types"
import { env } from "../site/env.mjs"
import { locations } from "./locations"

export const siteConfig: SiteConfig = {
  name: "Kamil Agency",
  description:
    "Kamil Agency - Top-rated insurance agency offering comprehensive coverage in D.C., Maryland, and Virginia. Get affordable quotes for home, auto, commercial, renters, landlord, life, general liability, and umbrella insurance. Secure your future with the best policies tailored to your needs.",
  url: env.NEXT_PUBLIC_APP_URL as string,
  quoteURL:
    "https://adb4.superioraccess.com/Platform.aspx?j=JyWP37Ak5A5VzpUOJ6EqMw%3d%3d&t=Ts2us1y3JpYfWhn3OZt9HYSD4gEC%2fk1r5rhXtiIO1A8cMiXa8oAp%2bPv2GzROr%2fa6zLwouEgCgwC8EXRpmCFaJQ%3d%3d",
  commercialQuoteURL: "/quote/commercial/start",
  ogImage: "/og.jpg",
  contactNumber: "(301) 447-0444",
  contactEmail: "info@kamilagency.com",
  locations: locations,
}
