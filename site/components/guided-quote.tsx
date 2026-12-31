"use client"
import { useEffect, useState, useRef, FormEvent } from "react"
import {
  Car,
  Home,
  Layers,
  Key,
  CheckCircle,
  ArrowRight,
  Phone,
  Check,
} from "lucide-react"
import { siteConfig } from "@/config/site"
import {
  languages,
  lineNames,
  choices,
  RequestDetails,
} from "@/lib/quote-request"
import { visitAttribution } from "@/lib/lead-attribution"
import { trackAnalyticsEvent } from "@/lib/analytics"
import { copy } from "./quote-copy"

type Lang = keyof typeof languages
type Line = keyof typeof lineNames
const lines = Object.keys(lineNames) as Line[]
const icons = [Car, Home, Layers, Key]
const draftKey = "ka:quote:v1"
const digits = (s: string) =>
  s.replace(/[٠-٩]/g, (n) => String(n.charCodeAt(0) - 1632))
const input =
  "block w-full rounded-lg border bg-background px-3 py-3 mt-1 text-base font-normal"
const option = (active: boolean) =>
  "flex min-h-[52px] items-center gap-3 text-start font-medium rounded-xl border p-3 transition hover:border-blue-500 " +
  (active
    ? "bg-blue-50 text-blue-950 border-blue-600 ring-1 ring-blue-600 dark:bg-blue-950 dark:text-white"
    : "bg-background")
type Draft = {
  compare: boolean
  line: Line
  detail: number
  timing: number
  lang: Lang
  step: number
}
export function GuidedQuote() {
  const [lang, language] = useState<Lang>("en"),
    [step, go] = useState(0),
    [line, choose] = useState<Line | null>(null)
  const [detail, setDetail] = useState(-1),
    [timing, setTiming] = useState(-1),
    [zip, setZip] = useState("")
  const [by, contact] = useState<RequestDetails["by"]>("email")
  const [busy, setBusy] = useState(false),
    [failed, error] = useState(false),
    [sent, success] = useState(false)
  const [compare, setCompare] = useState(false)
  const [draft, setDraft] = useState<Draft | null>(null)
  const submitting = useRef(false),
    heading = useRef<HTMLHeadingElement>(null)
  const t = copy[lang],
    index = line ? lines.indexOf(line) : 0
  useEffect(() => {
    const p = new URLSearchParams(window.location.search)
    const locale = p.get("lang"),
      product = p.get("line") as Line
    if (locale === "es" || locale === "ar") language(locale)
    if (lines.includes(product)) {
      choose(product)
      const detail = p.get("detail")
      if (detail && /^[0-3]$/.test(detail) && choices[product][Number(detail)])
        setDetail(Number(detail))
      if (p.get("start") === "1") {
        try {
          const entry = JSON.parse(sessionStorage.getItem("ka:start") || "null")
          sessionStorage.removeItem("ka:start")
          if (
            entry?.line === product &&
            entry.expires > Date.now() &&
            /^\d{5}$/.test(entry.zip)
          ) {
            setZip(entry.zip)
            go(1)
            return
          }
        } catch {
          /* Allow manual entry below. */
        }
      }
    }
    try {
      const d = JSON.parse(sessionStorage.getItem(draftKey) || "null")
      if (
        d &&
        lines.includes(d.line) &&
        (!product || product === d.line) &&
        [1, 2].includes(d.step) &&
        Object.keys(languages).includes(d.lang) &&
        (d.step === 1 ||
          (choices[d.line as Line][d.detail] && [0, 1, 2].includes(d.timing)))
      )
        setDraft(d)
    } catch {}
  }, [])
  function move(n: number) {
    go(n)
    error(false)
    setDraft(null)
    try {
      if (n === 0) sessionStorage.removeItem(draftKey)
      else
        sessionStorage.setItem(
          draftKey,
          JSON.stringify({ line, detail, timing, lang, compare, step: n })
        )
    } catch {}
    requestAnimationFrame(() => heading.current?.focus())
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!line || submitting.current) return
    if (step < 2) {
      move(step + 1)
      trackAnalyticsEvent("quote_request_step", {
        step: step + 1,
        quote_type: line,
        language: lang,
      })
      return
    }
    const f = new FormData(e.currentTarget)
    if (f.get("permission") !== "on") return
    const details: RequestDetails = {
      line,
      lang,
      detail,
      timing,
      zip,
      by,
      compare: line !== "bundle" && compare,
      permission: true,
      uploadLink: f.get("uploadLink") === "on",
      carrier: String(f.get("carrier") || "").trim() || undefined,
      renewal: digits(String(f.get("renewal") || "")) || undefined,
    }
    submitting.current = true
    setBusy(true)
    error(false)
    const res = await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: f.get("name"),
        website: f.get("website"),
        [by]: digits(String(f.get(by))).trim(),
        quote: details,
        attribution: visitAttribution(),
      }),
    }).catch(() => null)
    setBusy(false)
    submitting.current = false
    if (!res?.ok) {
      error(true)
      return
    }
    success(true)
    move(0)
    trackAnalyticsEvent("generate_lead", {
      form_name: "guided_quote",
      insurance_type: line,
      language: lang,
    })
  }
  return (
    <main
      lang={lang}
      dir={lang === "ar" ? "rtl" : "ltr"}
      className="bg-secondary/60 px-4 py-8 sm:py-16"
    >
      <div className="mx-auto max-w-5xl">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm font-semibold">{t.intro}</span>
          <div className="flex rounded-full border bg-background p-1">
            {(Object.keys(languages) as Lang[]).map((l) => (
              <button
                key={l}
                lang={l}
                disabled={busy}
                aria-pressed={l === lang}
                onClick={() => language(l)}
                className={
                  "rounded-full px-3 py-2 text-sm " +
                  (l === lang ? "bg-blue-700 text-white" : "")
                }
              >
                {languages[l]}
              </button>
            ))}
          </div>
        </div>
        <div className="grid overflow-hidden rounded-3xl border bg-background shadow-lg md:grid-cols-[32%_1fr]">
          <aside className="flex flex-col justify-between gap-6 bg-slate-950 p-5 text-white md:p-8">
            <ol className="flex justify-between gap-2 md:flex-col md:gap-7">
              {t.steps.map((s, i) => (
                <li
                  key={s}
                  className={
                    "flex flex-col items-center gap-2 text-xs sm:flex-row sm:text-base " +
                    (i > step && !sent ? "text-slate-300" : "font-semibold")
                  }
                >
                  <span
                    className={
                      "grid size-8 place-items-center rounded-full " +
                      (i === step && !sent
                        ? "bg-blue-600"
                        : i < step || sent
                        ? "bg-teal-700"
                        : "border border-slate-500")
                    }
                  >
                    {i < step || sent ? <Check size={17} /> : i + 1}
                  </span>
                  {s}
                </li>
              ))}
            </ol>
            <div className="hidden md:block">
              <p className="mb-2 text-sm text-slate-300">{t.help}</p>
              <a
                className="flex items-center gap-2 font-semibold"
                href={"tel:" + siteConfig.contactNumber.replace(/\D/g, "")}
              >
                <Phone size={17} />
                <bdi dir="ltr">{siteConfig.contactNumber}</bdi>
              </a>
            </div>
          </aside>
          <section className="min-w-0 p-5 sm:p-10">
            <h1
              ref={heading}
              tabIndex={-1}
              className="mb-4 text-2xl font-bold tracking-tight outline-none sm:text-3xl"
            >
              {sent ? t.done : [t.title, t.which, t.contact][step]}
            </h1>
            {sent ? (
              <div role="status" className="space-y-5">
                <CheckCircle size={46} className="text-teal-600" />
                <p>{t.thanks}</p>
                <a className="underline" href={"/quote/request?lang=" + lang}>
                  {t.restart}
                </a>
              </div>
            ) : (
              <form method="post" onSubmit={submit}>
                <fieldset disabled={busy} className="min-w-0 space-y-5">
                  {step === 0 && (
                    <>
                      {draft && (
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted p-3 text-sm">
                          <button
                            type="button"
                            className="font-semibold underline"
                            onClick={() => {
                              choose(draft.line)
                              setDetail(draft.detail)
                              setTiming(draft.timing)
                              setCompare(draft.compare === true)
                              if (
                                !new URLSearchParams(location.search).has(
                                  "lang"
                                )
                              )
                                language(draft.lang)
                              go(draft.step)
                              setDraft(null)
                            }}
                          >
                            {t.resume} · {t.lines[lines.indexOf(draft.line)]}
                          </button>
                          <button type="button" onClick={() => move(0)}>
                            {t.restart}
                          </button>
                        </div>
                      )}
                      <p className="text-muted-foreground">{t.sub}</p>
                      <div className="grid grid-cols-2 gap-3">
                        {lines.map((l, i) => {
                          const Icon = icons[i]
                          return (
                            <button
                              type="button"
                              key={l}
                              aria-pressed={line === l}
                              onClick={() => {
                                if (line !== l) {
                                  choose(l)
                                  setCompare(false)
                                  setDetail(-1)
                                }
                                setDraft(null)
                              }}
                              className={
                                option(line === l) +
                                " flex-col justify-center py-6"
                              }
                            >
                              <Icon size={28} />
                              {t.lines[i]}
                            </button>
                          )
                        })}
                      </div>
                    </>
                  )}
                  {step === 1 && (
                    <>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {t.details[index].map((s, i) => (
                          <button
                            type="button"
                            key={s}
                            aria-pressed={detail === i}
                            className={option(detail === i)}
                            onClick={() => setDetail(i)}
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                      {line !== "bundle" && (
                        <label className="flex items-start gap-3 text-sm">
                          <input
                            type="checkbox"
                            checked={compare}
                            onChange={(e) => setCompare(e.target.checked)}
                            className="mt-1 size-4 shrink-0"
                          />
                          {t.bundle}
                        </label>
                      )}
                      <h2 className="font-semibold">{t.when}</h2>
                      <div className="grid gap-2 sm:grid-cols-3">
                        {t.times.map((s, i) => (
                          <button
                            type="button"
                            key={s}
                            aria-pressed={timing === i}
                            className={option(timing === i)}
                            onClick={() => setTiming(i)}
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                  {step === 2 && (
                    <>
                      <p className="rounded-lg bg-muted p-3 text-sm">
                        {t.lines[index]} · {t.details[index][detail]} ·{" "}
                        {t.times[timing]}
                        {compare && line !== "bundle" && (
                          <span className="mt-1 block">{t.bundle}</span>
                        )}
                      </p>
                      <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
                        <label className="text-sm font-medium">
                          {t.name}
                          <input
                            required
                            className={input}
                            name="name"
                            autoComplete="name"
                            minLength={2}
                            maxLength={100}
                            pattern=".*\S.*\S.*"
                          />
                        </label>
                        <label className="text-sm font-medium">
                          {t.zip}
                          <input
                            required
                            dir="ltr"
                            inputMode="numeric"
                            title={t.zipHint}
                            value={zip}
                            onChange={(e) => setZip(digits(e.target.value))}
                            className={input}
                            name="zip"
                            autoComplete="postal-code"
                            maxLength={5}
                            pattern="[0-9]{5}"
                          />
                        </label>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {(["email", "phone"] as const).map((m) => (
                          <button
                            type="button"
                            key={m}
                            aria-pressed={by === m}
                            className={option(by === m)}
                            onClick={() => contact(m)}
                          >
                            {t[m]}
                          </button>
                        ))}
                      </div>
                      <label className="block text-sm font-medium">
                        {t[by]}
                        {by === "email" ? (
                          <input
                            key="email"
                            className={input}
                            dir="ltr"
                            name="email"
                            type="email"
                            required
                            maxLength={254}
                            autoComplete="email"
                          />
                        ) : (
                          <input
                            key="phone"
                            className={input}
                            dir="ltr"
                            name="phone"
                            type="tel"
                            title={t.phoneHint}
                            required
                            maxLength={32}
                            autoComplete="tel"
                            onInput={(e) =>
                              (e.currentTarget.value = digits(
                                e.currentTarget.value
                              ))
                            }
                            pattern="(?:[+]?[ ]?1[ .\-]?)?(?:\(?[0-9]{3}\)?[ .\-]?)[0-9]{3}[ .\-]?[0-9]{4}"
                          />
                        )}
                      </label>
                      <details
                        className="rounded-lg border p-3 text-sm"
                        onInvalidCapture={(e) => {
                          e.currentTarget.open = true
                        }}
                      >
                        <summary className="cursor-pointer font-medium">
                          {t.existing}
                        </summary>
                        <div className="mt-4 grid gap-3 sm:grid-cols-2">
                          <label>
                            {t.carrier}
                            <input
                              className={input}
                              maxLength={80}
                              name="carrier"
                              autoComplete="off"
                            />
                          </label>
                          <label>
                            {t.renewal}
                            <input
                              className={input + " min-w-0"}
                              name="renewal"
                              type="month"
                              min="2000-01"
                              max="2099-12"
                              pattern="20[0-9]{2}-(0[1-9]|1[0-2])"
                              placeholder="YYYY-MM"
                              dir="ltr"
                            />
                          </label>
                        </div>
                        <label className="mt-4 flex items-start gap-2">
                          <input
                            type="checkbox"
                            name="uploadLink"
                            className="mt-1 size-4 shrink-0"
                          />
                          {t.upload}
                        </label>
                      </details>
                      <input
                        name="website"
                        className="hidden"
                        autoComplete="off"
                        tabIndex={-1}
                        aria-hidden="true"
                      />
                      <label className="flex items-start gap-2 text-sm">
                        <input
                          type="checkbox"
                          required
                          name="permission"
                          className="mt-1 size-4 shrink-0"
                        />
                        {t.permission}
                      </label>
                      {failed && (
                        <p role="alert" className="text-destructive">
                          {t.error}
                        </p>
                      )}
                    </>
                  )}
                  <div className="flex items-center justify-between gap-4 pt-2">
                    {step > 0 && (
                      <button
                        type="button"
                        className="p-2 font-medium underline"
                        onClick={() => move(step - 1)}
                      >
                        {t.back}
                      </button>
                    )}
                    <button
                      disabled={
                        !line || (step === 1 && (detail < 0 || timing < 0))
                      }
                      type="submit"
                      className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-3 font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                    >
                      {busy ? t.sending : step === 2 ? t.send : t.next}
                      <ArrowRight
                        className={lang === "ar" ? "rotate-180" : ""}
                        size={18}
                      />
                    </button>
                  </div>
                  <p className="text-xs leading-5 text-muted-foreground">
                    {t.note}{" "}
                    <a
                      href="/policy/privacy"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline"
                    >
                      {t.privacy}
                    </a>
                  </p>
                </fieldset>
              </form>
            )}
          </section>
        </div>
        <p className="mt-5 text-center text-sm md:hidden">
          {t.help}{" "}
          <a
            className="underline"
            href={"tel:" + siteConfig.contactNumber.replace(/\D/g, "")}
          >
            <bdi dir="ltr">{siteConfig.contactNumber}</bdi>
          </a>
        </p>
      </div>
    </main>
  )
}
