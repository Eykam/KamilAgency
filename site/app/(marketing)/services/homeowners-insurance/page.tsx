import { Metadata } from "next"
import { notFound } from "next/navigation"

import { services } from "@/config/services"
import ServicePage from "@/components/service-page"

export const metadata: Metadata = {
  title: "Washington, DC Homeowners Insurance Quotes",
  description:
    "Buying a DC rowhouse or renewing your policy? Compare home insurance with a local agent and get a checklist for closing, roof updates and rebuilding costs.",
  keywords:
    "homeowners insurance Washington DC, home insurance Washington DC, home insurance quotes Washington DC, homeowners insurance in Washington DC, DC home insurance, Maryland homeowners insurance, Virginia homeowners insurance",
  alternates: {
    canonical: "/services/homeowners-insurance",
    languages: {
      "en-US": "/services/homeowners-insurance",
      "es-US": "/es/seguro-de-casa",
      "ar-US": "/ar/home-insurance",
    },
  },
}
export default function HomeownersInsurance() {
  const service = services.find((service) => service.name === "Homeowners")
  return service ? <ServicePage {...service} /> : notFound()
}
