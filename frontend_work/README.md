# Navdurga Vastralaya - Billing (frontend)

Angular app: cash memo billing + stock tracking. Works on phone and PC.

## Run

```bash
npm install
npm start        # http://localhost:4200
npm run build    # production build in dist/
```

## Screens

- **New Bill** - same layout as the Excel cash memo. Pick category, then item; rate fills in, stock is checked, totals and amount in words update live.
- **Bills** - search by bill no., name or mobile; filter by date. Open a bill to print / save as PDF, share on WhatsApp, or cancel it (stock is returned).
- **Stock** - add products, add received stock, correct counts, change rates, low-stock alerts, and a history of every stock movement.

## Data

For now everything is saved in the browser (localStorage) through `src/app/store.service.ts`,
so the app works before the backend exists. When the Spring Boot API is ready, replace the
methods in that one file with HTTP calls - the screens do not need to change.
