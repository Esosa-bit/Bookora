# Bookora landing page and catalogue update

## What changed
- Rebuilt the public landing page with a warm cream, muted rose, burgundy and charcoal palette.
- Used the first portrait supplied for the hero image (`homeconnect-frontend/public/images/bookora-hero.jpg`).
- Added a subtle CSS wind animation over the hair area. This is a visual effect, not a frame-by-frame video animation.
- Added working links to Explore Services, How It Works, Login, Register, provider registration and the footer.
- Replaced the large multi-field hero form with a compact category search. Beauty category names and common search phrases route to the matching category when the catalogue API is available.
- Filtered public category views/search to the eight Bookora categories.
- Added migration `021_enforce_bookora_catalogue.sql` to reactivate the Bookora catalogue, deactivate legacy home-maintenance categories and ensure the main Bookora services exist.
- Kept historical migration `008_seed_service_catalog.sql` unchanged. Applied migrations should not be edited; later corrective migrations are safer.
- Changed database integration tests to be opt-in and guarded cleanup so a failed connection does not create a second `undefined.query` error.

## Run locally

### Backend
In a terminal:
```bash
cd homeconnect-backend
npm install
npm run migrate
npm run seed:locations
npm run seed:bookora-demo
npm run dev
```
Use your existing backend `.env`. `DATABASE_URL_DIRECT` should be the direct Neon connection string for migrations; `DATABASE_URL` is the application connection string. Do not paste credentials into chat.

### Frontend
In a second terminal:
```bash
cd homeconnect-frontend
npm install
npm run dev
```
The frontend `.env` should contain:
```env
VITE_API_URL=http://localhost:5000/api/v1
```
After migrations, refresh the browser with Ctrl+Shift+R.

## Tests
Run the backend unit/default suite:
```bash
cd homeconnect-backend
npm test
```
Database integration tests are skipped by default. They need a separate, disposable Neon test database and both `TEST_DATABASE_URL` and `RUN_DB_INTEGRATION_TESTS=true`.
In Git Bash:
```bash
RUN_DB_INTEGRATION_TESTS=true npm test
```
In PowerShell:
```powershell
$env:RUN_DB_INTEGRATION_TESTS='true'; npm test
```
Do not point `TEST_DATABASE_URL` at the main production database. Integration tests create records inside transactions and roll them back.

## Important verification note
The project dependencies could not be installed in the build environment because the npm registry request timed out. Therefore a full frontend build, backend typecheck and test run were not completed here. Run the commands above on your laptop after installing dependencies. The migration also needs to be applied to your Neon database before live categories and demo businesses appear.

## Final catalogue safeguards added in this correction
- The backend public catalogue query now allow-lists only the eight Bookora category slugs, even if an older category is accidentally left active in the database.
- The backend service-ID validation also rejects services belonging to legacy home-maintenance categories.
- The frontend catalog API filters the response to the same eight Bookora categories before it reaches booking, provider service management, search filters, Explore Services, and homepage consumers.
- The frontend displays the lash category consistently as “Lash Technicians”.
- The public catalogue endpoint now sends `Cache-Control: no-store` so browsers/proxies do not retain the old category list for an hour.
- Added a frontend unit test proving legacy plumbing/electrical categories are filtered out.


## Category scope update: Barbers removed

- Removed Barbers from the homepage category tiles and popular-service cards.
- Removed Barbers from the frontend category allowlist and quick-search suggestions.
- Removed Barbers from the backend public catalogue allowlist.
- Removed the two barber demo businesses and changed the sample booking to a makeup service.
- Added migration `022_remove_barbers_from_bookora_catalogue.sql` to deactivate the Barbers category, its catalogue services, and business-service listings while retaining historical records.
- Historical migrations `019` and `021` were not edited because previously applied migrations should remain immutable.
- Run `npm run migrate` in the backend after updating the project.


## Latest service scope correction: no barbers; add self-care services

- Barbers remain excluded from the public catalogue and are deactivated by migration `023_bookora_self_care_services.sql` (historical migration files are retained).
- The seventh public category is displayed as **Facials & Massage** (database slug `spa-wellness`).
- Added/ensured facial, deep-cleansing facial, hydrating facial, relaxation massage, deep-tissue massage, foot massage and foot spa services.
- Added/ensured classic manicure, gel manicure, pedicure, gel pedicure and spa pedicure under Nail Technicians.
- Added Foot Massage to the Skin & Serenity demo business. Existing demo nail businesses already include manicure and/or pedicure listings.
- Search terms `facial`, `massage`, `foot massage`, `manicure` and `pedicure` now route to the relevant catalogue category.
- Explore Services shows up to eight service chips per category, so the self-care options are visible without opening a separate page.

After extracting this ZIP, run `npm run migrate` in `homeconnect-backend`, then `npm run seed:bookora-demo` if you want the updated demo provider service listings.
