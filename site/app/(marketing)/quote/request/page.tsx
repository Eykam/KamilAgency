import type { Metadata } from "next"
import { GuidedQuote } from "@/components/guided-quote"
export const metadata: Metadata = {
  title: "Request an insurance quote from our team",
  description:
    "Tell Kamil Agency about your auto, home, condo or renters insurance needs in English, Spanish or Arabic.",
  alternates: { canonical: "/quote/request" },
}
export default function RequestPage() {
  return <GuidedQuote />
}
