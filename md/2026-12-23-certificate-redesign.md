# Certificate redesign (23 Dec 2026)

## What changed
- **New certificate design** (A4 landscape PDF), matching the design the owner supplied:
  - A column of five puzzle pieces on the left, one per team project; level 1 at the bottom ("Warm-up feature"), level 5 on top in orange ("Full product").
  - The real Huzzler logo, "Certificate of experience", the learner's name in large blue, their track, the average project score, the issue date (Lagos time), the certificate ID, and a QR code plus a clickable link to the public verify page.
  - Fonts: Inter and Inter Display (OFL licence), stored in `backend/src/content/fonts/`.
- **Drawing code:** `backend/src/services/certificatePdf.ts` (`renderCertificatePdf`). `certification.ts` calls it when a certificate is issued.
  - Long names shrink to fit on one line (from 46pt down to 16pt at most).
  - Yoruba tone marks that Unicode can't combine with a letter (for example ọ̀, Ẹ̀, ọ́) are drawn over the letter by hand, because PDFKit can't position combining accents.
- **Build:** the build copies the fonts to `dist/content/fonts`, and `vercel.json` includes them in the API function. Added the `qrcode` package.
- **Certificate page:** a new "What your certificate looks like" section shows an example (`frontend/public/certificate-sample.jpg`, made-up name "Ada Obi").
  - It appears for members working toward a certificate.
  - It also appears on the locked Certificate page for people without a plan (via the new `preview` prop on `PaidOnly`).

## Not changed
- Certificates already issued keep the old design; the stored PDFs weren't regenerated.

## Checks
- Backend: 104/104 tests passed; type check and build OK. The built `dist` code renders a valid PDF with its fonts.
- Frontend: type check, eslint and production build OK.
- Chrome with test data: the Certificate page on laptop and the locked view on phone have no overflow and no errors.
- Sample PDFs rendered for "Ada Obi" and for a long Yoruba name with accents; both fit and look right.
