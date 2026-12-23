# Free onboarding tests and live payments (23 Dec 2026)

Commit `b8ed919`, deployed to huzzler.tech and huzzler-api.

## What changed
- **Onboarding tests are free.** After the consents (and guardian approval for under-18s), learners can start the five tests without paying. The status goes `PAYMENT_PENDING → TESTING`.
- **A plan unlocks what comes next:** opportunities, team workspace, tokens and the certificate. "Paid" now means a plan is on file (`isPaid(status, plan_id)` in `backend/src/domain/journey.ts`). Everyone who was already past payment counts as paid.
- **Learners can pay before or after the tests.** If they pass before paying, their scores are kept and offers go out once they pay.
- **Dashboard:** the real dashboard opens with the free tests. Unpaid learners see an unlock banner ("Pay to unlock the next steps" / "You passed. Choose a plan to move on").
- **Locked pages:** Opportunities and Certificate show the banner instead of an error. The sidebar shows "Choose a plan" and locks Opportunities, Team workspace and Certificate.
- **Begin onboarding** now runs: consents → free tests → plan. The plan picker lives in `frontend/src/components/app/UnlockPlan.tsx`.
- **Refunds:** a full refund within 48 hours is allowed if no test was started *after paying* and no opportunity was accepted. The Terms, tutorial, FAQ seed and help guide now say this.

## Live payments
- `PAYSTACK_SECRET_KEY` is now the live key in `backend/.env` and on Vercel (huzzler-api, Production). The live public key is in `frontend/.env`, but the frontend doesn't use it (checkout runs on Paystack's hosted page).
- I created the live monthly plan with `npm run paystack:setup`: `PLN_tpuhyi83ozdtpkp`, saved to `plans.monthly`.

## Still to do (owner)
- Set the **live webhook URL** in Paystack (Settings → API Keys & Webhooks → Live) to `https://huzzler-api.vercel.app/api/webhooks/paystack`.
- Rotate the live keys, because they were pasted in chat.
- The 18 earlier "successful" payments are probably test-mode payments. Those accounts still have access.
- The live FAQ rows in the database still use the old wording. Only the seed file changed.
- The Terms text changed without a version bump, so users weren't asked to accept it again. Have a lawyer review it.
