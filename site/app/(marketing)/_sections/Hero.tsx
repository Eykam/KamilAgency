import { QuoteStart } from "@/components/quote-start"
import { cn } from "@/lib/utils"
import { buttonVariants } from "@/components/ui/button"
import { TrackedLink } from "@/components/tracked-link"

export default function HeroSection() {
  return (
    <section className="relative isolate flex min-h-[78svh] items-center overflow-hidden bg-gradient-to-br from-background via-secondary to-accent/30 py-8 sm:py-14">
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 -z-10 mx-auto h-96 max-w-5xl rounded-full bg-accent/20 blur-3xl"
      />
      <div className="container flex max-w-[68rem] flex-col items-center gap-4 text-center sm:gap-6">
        <p className="rounded-full border bg-background/80 px-4 py-2 text-sm font-semibold shadow-sm">
          Independent insurance agents · DC, MD & VA
        </p>
        <h1 className="relative font-heading text-3xl sm:text-5xl md:text-6xl lg:text-7xl">
          Compare insurance quotes
          <br className="hidden sm:block" /> with a local agent
        </h1>

        <p className="max-w-[42rem] leading-normal sm:text-xl sm:leading-8">
          Compare auto, home and renters coverage with Kamil Agency. We can help in English, Spanish or Arabic.
        </p>
        <div className="w-full max-w-3xl">
          <QuoteStart />
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          <TrackedLink
            href={"/quote"}
            className={cn(buttonVariants({ size: "lg" }), "min-w-40 shadow-md")}
            eventName="quote_start"
            eventParams={{ link_location: "hero" }}
          >
            Business &amp; other quotes
          </TrackedLink>
          <TrackedLink
            href="tel:+12404007393"
            className={cn(
              buttonVariants({ variant: "outline", size: "lg" }),
              "min-w-40 border-primary bg-background/80"
            )}
            eventName="click_to_call"
            eventParams={{ link_location: "hero" }}
          >
            Call (240) 400-7393
          </TrackedLink>
        </div>
      </div>
    </section>
  )
}
