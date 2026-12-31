# Personal quote requests

Use /quote/request for personal lines. For campaigns, set line to auto, home, property (condo or renters) or bundle, and lang to en, es or ar. For example, /quote/request?line=bundle&lang=es&utm_source=facebook&utm_medium=paid-social&utm_campaign=winter-bundle opens the Spanish bundle flow. Never use personal data in URLs or campaign tags.

The form asks for permission to reply to a specific inquiry. No marketing enrollment, external CRM delivery or automated customer follow-up is enabled. Personal quote requests and personal-line callbacks are routed to Mohamed’s business inbox. General and commercial inquiries retain the agency inbox. A secure upload link request is flagged for manual follow-up, with no files collected by this form. To distinguish Google Business Profile visits use /?utm_source=google&utm_medium=maps&utm_campaign=business-profile on the listing. Google referrers without a Maps path or tag are classified as organic when recognizable. Local guide slugs are the default campaign for untagged visits. Email is sent using the website's existing SMTP_FROM and POSTMARK_API_TOKEN. Google Analytics receives step, product and language events. The first and last channel labels travel with the request in the same tab. Links to a separate rater are still available and do not count as completed website requests.

## Optional persistent delivery and reports

Without LEAD_DATABASE_URL, inquiries go directly to Postmark. An error keeps the form open for a retry, with duplicate protection for two minutes on a warm server. No persistent history or scheduled retry is available in that mode.

1. Apply ops/leads.sql to a dedicated PostgreSQL database over TLS. Provide a restricted runtime login with SELECT, INSERT and UPDATE on both tables.
2. Store a fresh 32-byte hex LEAD_ENCRYPTION_KEY, separate high-entropy LEAD_REPORT_SECRET and LEAD_RETRY_SECRET (at least 32 characters each), and LEAD_DATABASE_URL in the server environment. Keep them out of public variables and client code. Use separate test and production settings. Preserve the encryption key while deliveries are pending.
3. Configure a private scheduler to GET /api/lead-reports every minute with Authorization set to Bearer followed by the retry secret. Use /lead-reports with the reporting key to check pending requests and requeue exhausted attempts. Do not put either key in URLs.
4. Verify duplicate submission, an interrupted delivery and subsequent retry in staging with fictional contacts before activation. Acknowledge only after storage commits. Each invocation processes up to four due jobs. Up to six attempts run with backoff. If a send succeeds but its acknowledgment fails, reconcile by request ID before requeueing.
5. Delivery acceptance clears the encrypted payload. The table retains a keyed duplicate fingerprint and reporting fields. Use the agency retention schedule for those records and backups. Check exhausted requests routinely. Reports group website inquiries by the month received in Eastern time and last campaign. Spend, agency revenue and policies bound are manual totals.

Run bun test ops/leads.test.mjs from the site folder. The tests replace the mail client and do not send messages.
