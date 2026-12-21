// Sends one test email through Resend. Defaults to the support inbox.
//   npm run email:test -- you@example.com
import { env } from "../src/config/env.js";
import { deliverEmail, emailLayout, emailReady } from "../src/lib/notify.js";

if (!emailReady()) {
  console.log("RESEND_API_KEY is not set in .env");
  process.exit(1);
}
const to = process.argv[2] ?? env.SUPPORT_EMAIL;
const r = await deliverEmail(
  to,
  "Huzzler email is working ✅",
  emailLayout("Huzzler can send email", "<p>This test confirms the platform can send receipts, guardian approvals and support replies through Resend.</p>"),
);
console.log(r.ok ? `✓ Test email sent to ${to} from ${env.EMAIL_FROM}` : `✗ Resend rejected it: ${r.error}`);
process.exit(r.ok ? 0 : 1);
