# Runbook Operatiu — Web Ortopèdia Soler

## 1. Forçar una sincronització manual
- Localment: `npx tsx scripts/sync/run-sync.ts && npx tsx scripts/validate-data.ts`
- A GitHub Actions: pestanya **Actions** → **Sync Catalog (Ortopedia Soler)** → **Run workflow**.

## 2. Fer rollback d'un snapshot
Si una sincronització ha introduït dades errònies:
```bash
npx tsx scripts/sync/rollback.ts
# O especificant un snapshot concret:
npx tsx scripts/sync/rollback.ts --snapshot=2026-12-29T03-30-00-000Z
```

## 3. Protegir o corregir dades i traduccions
- **Productes:** editar `data/overrides/products.overrides.json` per amagar un producte (`"isHidden": true`), destacar-lo (`"featured": true`) o ajustar camps sense que el *sync* els sobreescrigui.
- **Glossari ortopèdic:** editar `data/i18n/glossary.json` i incrementar `"version"` quan s'afegeixin termes nous.
- **Emparellament CA ↔ ES:** afegir parells manuals a `data/overrides/url-match.json`.

## 4. Checklist de tall de domini (*Cutover DNS*)
1. Confirmar totes les dades `TBD` a `src/config/site.ts`.
2. Configurar `NEXT_PUBLIC_ENABLE_INDEXING=true` en producció.
3. Redirigir `SOURCE_BASE_URL` a un subdomini *legacy* (o desactivar el cron si es passa a gestió directa).
4. Enviar `https://www.ortopediasoler.cat/sitemap.xml` a Google Search Console.
