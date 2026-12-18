# Going live: checklist

What to do before (and soon after) putting the website online. Each item says why it matters.

## 1. Photos: switch to Cloudinary (required)

On your computer, uploaded photos are saved in `backend/uploads/`. On hosting such as Railway, that folder is **wiped on every redeploy or restart**, so photos would disappear. In production the server refuses local uploads for this reason.

1. Create a free account at cloudinary.com.
2. In the Cloudinary dashboard, copy **Cloud name**, **API key** and **API secret**.
3. Set them as environment variables on the hosting service (not in Git):
   ```
   CLOUDINARY_CLOUD_NAME=...
   CLOUDINARY_API_KEY=...
   CLOUDINARY_API_SECRET=...
   ```
4. Upload the tour, destination and site photos again from the admin. Photos uploaded locally are not moved automatically.

## 2. Database backups (required)

The database holds every reservation and payment. Back it up regularly.

- **On your computer:** `cd backend` then `npm run backup`. It writes `backend/backups/onit-<date>_<time>.sql` and keeps the newest 14. To save to another folder (an external drive or a Google Drive folder): `npm run backup -- "D:\Backups\onit"`.
  - It needs MySQL's own `mysqldump`. `backend/.env` has `MYSQLDUMP_PATH` set to the MySQL 8.3 one. (XAMPP's `mysqldump` cannot log in to MySQL 8.)
  - To run it every day automatically: Windows **Task Scheduler** → Create Basic Task → Daily → Start a program: `npm`, arguments `run backup`, start in `C:\Users\Admin\Desktop\onit\backend`.
- **On the hosting service:** turn on the provider's automatic MySQL backups (Railway: the database service's **Backups** tab), and download a copy now and then.
- **Restore:** `mysql -u USER -p DATABASE < onit-<date>.sql`. Try a restore once into a test database so you know it works.
- Backup files contain customer data: keep them private. The `backups/` folder is excluded from Git.

## 3. Email (required)

See [EMAIL_SETUP.md](EMAIL_SETUP.md). Set `ADMIN_NOTIFY_EMAILS` so the office gets new reservations, inquiries and "I've paid" notes by email.

## 4. Reminder emails (on by default)

The server sends:
- a **trip reminder** the day before each confirmed tour (pick-up time, meeting place, what is still to pay), and
- one **payment reminder** up to 3 days before a confirmed tour that still has a balance (skipped when the customer already said "I've paid").

They run inside the backend every 30 minutes, so the backend must be running. To turn them off, set `REMINDERS_ENABLED=false`.

## 5. Spam protection (already on)

- Reservations, trips, the contact form and "find my reservation" are **rate-limited** per IP address.
- The reservation, trip and contact forms have a **hidden field** that people never see; submissions that fill it in (bots) are refused.
- If spam still gets through later, the next step is a CAPTCHA (e.g. Cloudflare Turnstile) on the forms.

## 6. Settings to fill in from the admin

- **Settings → Business:** company email (check the spelling), phone, address; **Prices in other currencies** (e.g. USD and EUR rates) so foreign visitors see an estimate.
- **Settings → Social:** Messenger link, WhatsApp and Viber numbers. They appear in the floating **Chat with us** button on every page.
- **Settings → Payments:** the Wise payment link and your GCash / bank details.
- **Each tour:** pick-up details, **What to bring** and **FAQs**.
