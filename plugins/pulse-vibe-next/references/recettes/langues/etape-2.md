### 2. The language of each request

The language is read in the `[locale]` segment with `next/root-params`, without a request header: the pages stay prerendered with Cache Components. Leave out `setRequestLocale`: next-intl presents it as a legacy API.

<!-- fichier: src/lib/i18n/request.ts -->
```ts
// src/lib/i18n/request.ts
import { routing } from "@src/config/i18n";
import { notFound } from "next/navigation";
import * as rootParams from "next/root-params";
import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";

export default getRequestConfig(async ({ locale }) => {
  // La langue vient du segment [locale] de l'adresse, lue sans en-tête : les pages restent prérendables.
  if (!locale) {
    const valeur = await rootParams.locale();
    if (hasLocale(routing.locales, valeur)) {
      locale = valeur;
    } else {
      notFound();
    }
  }
  return {
    locale,
    messages: (await import(`./messages/${locale}.json`)).default,
  };
});
```

