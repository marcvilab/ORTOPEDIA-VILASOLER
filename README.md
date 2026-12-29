# Ortopèdia Soler · Nova Web Multi-idioma i Sync Automàtic

Nova plataforma web per a **Ortopèdia Soler** (Girona), construïda amb **Next.js 16**, **React 19**, **TypeScript**, **Tailwind CSS v4** i **next-intl**, amb extracció i sincronització automàtica des d'[ortopediasoler.cat](https://www.ortopediasoler.cat/ca/).

## Característiques principals
- **Multi-idioma natiu (4 idiomes):** Català (`ca`), Castellà (`es`), Anglès (`en`) i Francès (`fr`) amb rutes localitzades, `hreflang` recíproc i resolució automàtica de *slugs*.
- **Light Mode & Dark Mode:** Detecció automàtica del sistema i selector persistent accessible (`next-themes`).
- **Sincronització automàtica resilient (`scripts/sync/`):**
  - Scraper *polite* amb protecció anti-SSRF i descàrrega/optimització local d'imatges WebP (`sharp`).
  - *Circuit breaker*, detecció de canvis per `contentHash`, baixes graduals (`active → pending_removal → archived`), backups versionats i *rollback* (`scripts/sync/rollback.ts`).
  - *Pipeline* de traducció amb memòria cau persistent i glossari ortopèdic (`data/i18n/glossary.json`), compatible amb DeepL o LLM.
- **Compliment normatiu i accessibilitat:** Avís RGPD art. 9 al formulari de contacte, mapa *facade* sense càrrega prèvia de tercers, banner de cookies AEPD i dades estructurades Schema.org (`MedicalBusiness`, `Product`, `BreadcrumbList`).

## Ordres principals
```bash
npm install
npm run sync         # Sincronitza catàleg, imatges i traduccions
npm run validate     # Valida esquemes Zod i imatges locals
npx tsx scripts/check-links.ts
npm run typecheck    # Comprovació TypeScript
npm test             # Tests unitaris (Vitest)
npm run build        # Build de producció Next.js 16
npm run start        # Servidor de producció
```

Consulta [docs/runbook.md](docs/runbook.md) i [.env.example](.env.example) per a la configuració d'entorns, *rollback* i desplegament.
