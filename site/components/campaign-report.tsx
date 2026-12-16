"use client"
import { useState, useRef } from "react"
type Row = {
  source: string
  medium: string
  campaign: string
  leads: number
  urgent: number
  sent: number
  spend: number
  income: number
  bound: number
}
type Job = {
  id: string
  priority: string
  received: string
  next_attempt: string
  attempts: number
}
type Report = { rows: Row[]; queue: Job[] }
const usd = (v: number) =>
  v.toLocaleString("en-US", { style: "currency", currency: "USD" })
const field = "rounded-md border bg-background px-3 py-2 text-sm"
const button =
  "rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60"
export function CampaignReport() {
  const token = useRef<HTMLInputElement>(null)
  const [month, setMonth] = useState(() =>
    new Intl.DateTimeFormat("sv-SE", {
      timeZone: "America/New_York",
      year: "numeric",
      month: "2-digit",
    }).format(new Date())
  )
  const [report, show] = useState<Report>(),
    [busy, setBusy] = useState(false),
    [message, note] = useState("")
  async function load(action = "report", data: object = {}) {
    setBusy(true)
    note("")
    try {
      const r = await fetch("/api/lead-reports", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token.current?.value.trim(),
        },
        body: JSON.stringify({ month, action, ...data }),
      })
      if (!r.ok) {
        if (r.status === 401) show(undefined)
        note(
          r.status === 401
            ? "Check the agency reporting key."
            : "Reports are unavailable. Check storage and try again."
        )
        return
      }
      show(await r.json())
      if (action === "results") note("Campaign results saved.")
    } catch {
      note("Unable to reach the reporting service.")
    } finally {
      setBusy(false)
    }
  }
  const rows = report?.rows || []
  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-10">
      <h1 className="text-3xl font-bold">Campaign reports</h1>
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          void load()
        }}
      >
        <label>
          Reporting key
          <input
            className={field + " block"}
            type="password"
            autoComplete="off"
            ref={token}
            required
            disabled={busy}
            onChange={() => show(undefined)}
          />
        </label>
        <label>
          Month
          <input
            className={field + " block"}
            type="month"
            value={month}
            required
            disabled={busy}
            onChange={(e) => {
              setMonth(e.target.value)
              show(undefined)
            }}
          />
        </label>
        <button className={button} disabled={busy}>
          {busy ? "Loading…" : "View report"}
        </button>
        {report && (
          <button
            type="button"
            disabled={busy}
            className={field}
            onClick={() => {
              show(undefined)
              note("")
              if (token.current) token.current.value = ""
            }}
          >
            Lock
          </button>
        )}
      </form>
      <p role="status">{message}</p>
      {report && (
        <>
          <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {(["leads", "urgent", "sent", "bound"] as const).map((k, i) => (
              <div key={k} className="rounded-xl border p-4">
                <p>
                  {
                    [
                      "Inquiries",
                      "Within 7 days",
                      "Accepted by mail service",
                      "Bound",
                    ][i]
                  }
                </p>
                <strong className="text-3xl">
                  {rows.reduce((a, row) => a + row[k], 0)}
                </strong>
              </div>
            ))}
          </section>
          <h2 className="text-xl font-semibold">
            Last campaign before inquiry
          </h2>
          <p className="text-sm text-muted-foreground">
            Enter total ad spend, agency revenue and policies bound for each
            group. Return uses agency revenue less spend, divided by spend.
            Inquiries include contact and referral forms. Months use Eastern
            time.
          </p>
          {!rows.length && <p>No inquiries recorded for this month.</p>}
          {rows.map((r) => (
            <section key={JSON.stringify(r)} className="rounded-2xl border p-5">
              <h3 className="break-words text-lg font-semibold">
                {r.source} / {r.medium} · {r.campaign || "Untagged"}
              </h3>
              <p className="my-3 text-sm">
                {r.leads} inquiries · {r.urgent} urgent · {r.sent} accepted ·{" "}
                {r.spend
                  ? usd(r.spend / r.leads) +
                    " per inquiry · " +
                    ((r.income / r.spend - 1) * 100).toFixed(1) +
                    "% return"
                  : "No spend recorded"}
              </p>
              <form
                className="flex flex-wrap items-end gap-3"
                onSubmit={(e) => {
                  e.preventDefault()
                  const f = new FormData(e.currentTarget)
                  void load("results", {
                    results: {
                      source: r.source,
                      medium: r.medium,
                      campaign: r.campaign,
                      spend: Number(f.get("spend")),
                      income: Number(f.get("income")),
                      bound: Number(f.get("bound")),
                    },
                  })
                }}
              >
                {(["spend", "income", "bound"] as const).map((k, i) => (
                  <label key={k} className="text-sm">
                    {["Spend ($)", "Agency revenue ($)", "Policies bound"][i]}
                    <input
                      name={k}
                      className={field + " block w-36"}
                      required
                      type="number"
                      defaultValue={r[k]}
                      min={0}
                      step={i === 2 ? 1 : 0.01}
                    />
                  </label>
                ))}
                <button disabled={busy} className={button}>
                  Save results
                </button>
              </form>
            </section>
          ))}
          <section className="space-y-3 rounded-2xl bg-muted p-5">
            <h2 className="text-xl font-semibold">
              Delivery queue · all months
            </h2>
            {!report.queue.length ? (
              <p>All requests delivered to the mail service.</p>
            ) : (
              <>
                <button
                  disabled={busy}
                  className={button}
                  onClick={() => load("retry")}
                >
                  Retry due requests
                </button>
                {report.queue.map((job) => (
                  <div
                    className="flex flex-wrap items-center justify-between gap-2"
                    key={job.id}
                  >
                    <span>
                      {job.id.slice(0, 8)} · {job.priority} ·{" "}
                      {new Date(job.received).toLocaleString()} · {job.attempts}{" "}
                      attempts
                    </span>
                    {job.attempts >= 6 ? (
                      <button
                        className={field}
                        disabled={
                          busy || Date.parse(job.next_attempt) > Date.now()
                        }
                        onClick={() => load("retry", { id: job.id })}
                      >
                        Requeue
                      </button>
                    ) : (
                      <span>
                        Due {new Date(job.next_attempt).toLocaleString()}
                      </span>
                    )}
                  </div>
                ))}
              </>
            )}
          </section>
        </>
      )}
    </main>
  )
}
