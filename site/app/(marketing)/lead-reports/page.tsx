import type { Metadata } from "next"
import { CampaignReport } from "@/components/campaign-report"
export const metadata: Metadata = {
  title: "Campaign reports",
  robots: { index: false, follow: false },
}
export default function Reports() {
  return <CampaignReport />
}
