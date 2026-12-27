### 2. Récupérer une adresse sans ouvrir le réseau interne

`recupererAdresse()` remplace `fetch()` pour toute adresse venue de l'extérieur. Dans l'ordre :

1. seulement `http` et `https`, sans identifiant dans l'adresse, sur les ports 80 et 443, plus ceux de l'option `portsPermis` (forme de l'adresse : `adresseWeb` du squelette) ; si l'option `sitesPermis` est donnée, seulement ces sites ;
2. le nom est résolu, **chaque** adresse obtenue est vérifiée, et la connexion se fait sur l'adresse vérifiée : pas de seconde résolution, donc pas de changement d'adresse entre la vérification et la connexion (« DNS rebinding ») ;
3. délai de 5 secondes pour tout l'échange ;
4. réponse lue sans dépasser 1 Mo ;
5. 3 redirections au plus, chacune revérifiée comme la première adresse.

`recupererAdresse()` passe par `node:http` et `node:https`, dont l'option `lookup` décide de l'adresse de connexion ; `fetch()` ne la propose pas sans paquet de plus. Le résolveur et la règle des adresses se remplacent dans les tests.

<!-- fichier: src/lib/securite/recuperer-adresse.ts -->
```ts
// src/lib/securite/recuperer-adresse.ts
import "server-only";
import { lookup as lookupSysteme } from "node:dns/promises";
import { request as requeteHttp } from "node:http";
import { request as requeteHttps } from "node:https";
import { isIP, type LookupFunction } from "node:net";
import { adresseWeb } from "./adresse-web";
import { adresseInterdite } from "./adresses-interdites";

export type AdresseResolue = { address: string; family: number };
export type Resolveur = (nom: string) => Promise<AdresseResolue[]>;

export type OptionsRecuperation = {
  /** Taille maximale de la réponse, en octets (1 Mo par défaut). */
  tailleMax?: number;
  /** Délai de tout l'échange, redirections comprises (5 s par défaut). */
  delaiMs?: number;
  /** Seuls ces sites sont permis (nom exact, ex. "www.youtube.com") ; sans liste : tout site public. */
  sitesPermis?: string[];
  /** Ports permis en plus de 80 et 443 (ex. "8443" pour une API). */
  portsPermis?: string[];
  /** Tests : un autre résolveur, une autre règle des adresses. */
  resoudre?: Resolveur;
  estInterdite?: (ip: string) => boolean;
};

export type ReponseExterne = {
  statut: number;
  type: string | null;
  corps: Uint8Array;
  /** L'adresse finale, après les redirections. */
  adresse: string;
};

/** L'adresse est refusée ou la réponse dépasse une limite : rien de son contenu n'est rendu. */
export class AdresseRefusee extends Error {}

const REDIRECTIONS_MAX = 3;
const PORTS_PAR_DEFAUT = ["", "80", "443"];

const resolveurSysteme: Resolveur = (nom) =>
  lookupSysteme(nom, { all: true, verbatim: true });

/** Vérifie l'adresse avant toute connexion ; rend l'URL à appeler. */
function adresseAcceptable(
  adresse: string,
  options: OptionsRecuperation,
): URL {
  const normalisee = adresseWeb(adresse);
  if (!normalisee) throw new AdresseRefusee("adresse non web");
  const url = new URL(normalisee);
  if (url.username || url.password)
    throw new AdresseRefusee("identifiant dans l'adresse");
  if (![...PORTS_PAR_DEFAUT, ...(options.portsPermis ?? [])].includes(url.port))
    throw new AdresseRefusee("port refusé");
  if (options.sitesPermis && !options.sitesPermis.includes(url.hostname))
    throw new AdresseRefusee("site hors de la liste");
  return url;
}

/** La résolution qui vérifie chaque adresse obtenue, branchée sur la connexion. */
function resolutionVerifiee(
  resoudre: Resolveur,
  estInterdite: (ip: string) => boolean,
): LookupFunction {
  return (nom, options, rappel) => {
    resoudre(nom)
      .then((adresses) => {
        const premiere = adresses[0];
        if (!premiere || adresses.some((a) => estInterdite(a.address)))
          throw new AdresseRefusee("adresse du réseau interne");
        if (options.all) rappel(null, adresses);
        else rappel(null, premiere.address, premiere.family);
      })
      .catch((erreur: NodeJS.ErrnoException) => rappel(erreur, "", 0));
  };
}

type Etape =
  | { suivante: string }
  | { reponse: Omit<ReponseExterne, "adresse"> };

function unAppel(
  url: URL,
  options: Required<Pick<OptionsRecuperation, "tailleMax">> & {
    lookup: LookupFunction;
    signal: AbortSignal;
  },
): Promise<Etape> {
  const requete = url.protocol === "https:" ? requeteHttps : requeteHttp;
  return new Promise((resoudre, rejeter) => {
    const appel = requete(
      url,
      {
        method: "GET",
        lookup: options.lookup,
        signal: options.signal,
        headers: { "user-agent": "apercu-de-lien", accept: "*/*" },
      },
      (reponse) => {
        const statut = reponse.statusCode ?? 0;
        const destination = reponse.headers.location;
        if (statut >= 300 && statut < 400 && destination) {
          reponse.resume();
          resoudre({ suivante: new URL(destination, url).href });
          return;
        }
        const annoncee = Number(reponse.headers["content-length"]);
        if (annoncee > options.tailleMax) {
          reponse.destroy();
          rejeter(new AdresseRefusee("réponse trop grande"));
          return;
        }
        const morceaux: Buffer[] = [];
        let total = 0;
        reponse.on("data", (morceau: Buffer) => {
          total += morceau.byteLength;
          if (total > options.tailleMax) {
            reponse.destroy();
            rejeter(new AdresseRefusee("réponse trop grande"));
            return;
          }
          morceaux.push(morceau);
        });
        reponse.on("end", () =>
          resoudre({
            reponse: {
              statut,
              type: reponse.headers["content-type"] ?? null,
              corps: new Uint8Array(Buffer.concat(morceaux)),
            },
          }),
        );
        reponse.on("error", rejeter);
      },
    );
    appel.on("error", rejeter);
    appel.end();
  });
}

/** Récupère une adresse venue de l'extérieur, sans jamais toucher le réseau interne du serveur. */
export async function recupererAdresse(
  adresse: string,
  options: OptionsRecuperation = {},
): Promise<ReponseExterne> {
  const tailleMax = options.tailleMax ?? 1024 * 1024;
  const signal = AbortSignal.timeout(options.delaiMs ?? 5000);
  const estInterdite = options.estInterdite ?? adresseInterdite;
  const lookup = resolutionVerifiee(
    options.resoudre ?? resolveurSysteme,
    estInterdite,
  );
  let url = adresseAcceptable(adresse, options);
  for (let redirections = 0; ; redirections++) {
    // Une adresse IP écrite telle quelle ne passe pas par la résolution : elle se juge ici.
    const hote = url.hostname.replace(/^\[|\]$/g, "");
    if (isIP(hote) !== 0 && estInterdite(hote))
      throw new AdresseRefusee("adresse du réseau interne");
    const etape = await unAppel(url, { tailleMax, lookup, signal });
    if ("reponse" in etape) return { ...etape.reponse, adresse: url.href };
    if (redirections >= REDIRECTIONS_MAX)
      throw new AdresseRefusee("trop de redirections");
    url = adresseAcceptable(etape.suivante, options);
  }
}
```
