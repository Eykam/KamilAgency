import Link from "next/link"
import { notFound } from "next/navigation"
import { CheckCircle, Phone } from "lucide-react"
import { areas } from "@/config/local-quotes"
import { siteConfig } from "@/config/site"
import { QuoteStart } from "@/components/quote-start"

export const dynamicParams = false
export function generateStaticParams() {
  return areas.map(({ slug }) => ({ area: slug }))
}
type Props = { params: { area: string } }
function findArea({ params }: Props) {
  const area = areas.find((a) => a.slug === params.area)
  if (!area) notFound()
  return area
}

export function generateMetadata(props: Props) {
  const a = findArea(props)
  return {
    title: a.product + " quotes in " + a.place,
    description: a.intro,
    alternates: { canonical: "/insurance/" + a.slug },
  }
}

export default function AreaPage(props: Props) {
  const area = findArea(props)
  return (
    <main>
      <section className="bg-gradient-to-b from-secondary to-background px-4 py-10 sm:pt-16">
        <div className="mx-auto max-w-3xl">
          <Link
            href="/services"
            className="text-sm font-medium text-accent hover:underline"
          >
            Insurance services
          </Link>
          <h1 className="mt-4 font-heading text-4xl sm:text-5xl">
            {area.product} in {area.place}
          </h1>
          <p className="my-6 text-lg leading-relaxed text-muted-foreground">
            {area.intro}
          </p>
          <QuoteStart product={"detail" in area ? "landlord" : area.line} />
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm">
            <a
              href={"tel:" + siteConfig.contactNumber.replace(/\D/g, "")}
              className="inline-flex items-center gap-2 font-semibold text-accent"
            >
              <Phone aria-hidden size={16} />
              {siteConfig.contactNumber}
            </a>
            <div className="flex gap-4">
              {[
                ["es", "Español"],
                ["ar", "العربية"],
              ].map(([lang, label]) => (
                <Link
                  className="underline underline-offset-4"
                  lang={lang}
                  key={lang}
                  href={
                    "/quote/request?line=" +
                    area.line +
                    ("&lang=" + lang) +
                    ("detail" in area ? "&detail=2" : "")
                  }
                >
                  {label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-3xl px-4 pb-16 sm:px-0">
        <h2 className="text-2xl font-semibold">{area.question}</h2>
        <p className="mt-3 leading-7">{area.answer}</p>
        <h2 className="mb-4 mt-8 text-xl font-semibold">
          What to have ready for your agent
        </h2>
        <ul className="space-y-3">
          {area.checklist.map((item) => (
            <li key={item} className="flex gap-3">
              <CheckCircle
                aria-hidden
                className="mt-1 shrink-0 text-teal-600"
                size={18}
              />
              {item}
            </li>
          ))}
        </ul>
        <p className="mt-6 rounded-xl bg-secondary p-5 leading-7">
          Already insured? You can ask for a private link to share your
          declarations page when you request a quote. Your agent can use it to
          compare limits and deductibles.
        </p>
        <h2 className="mb-3 mt-10 text-xl font-semibold">More local guides</h2>
        <div className="flex flex-wrap gap-x-6 gap-y-3">
          {areas
            .filter(
              (a) =>
                a.slug !== area.slug &&
                (a.place.slice(-2) === area.place.slice(-2) ||
                  a.line === area.line)
            )
            .slice(0, 4)
            .map((a) => (
              <Link
                className="text-accent underline underline-offset-4"
                href={"/insurance/" + a.slug}
                key={a.slug}
              >
                {a.product} in {a.place}
              </Link>
            ))}
        </div>
      </section>
    </main>
  )
}
