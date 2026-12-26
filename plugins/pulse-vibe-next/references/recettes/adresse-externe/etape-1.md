### 1. Les adresses interdites

Une adresse donnée par une personne (aperçu de lien, import d'une image, flux RSS) peut viser **le réseau du serveur lui-même** : `http://localhost:5432`, la console d'administration d'un routeur, ou `http://169.254.169.254/`, l'adresse où un hébergeur range les clés de la machine. Le serveur irait lire ces adresses pour cette personne : c'est une **SSRF** (falsification de requête côté serveur).

Le nom d'un site ne suffit pas à juger : `interne.exemple.fr` peut pointer vers `10.0.0.5`, et un nom peut changer d'adresse entre deux résolutions. La règle juge donc **l'adresse IP obtenue**, juste avant la connexion.

`net.BlockList` de Node reconnaît aussi une adresse IPv4 écrite en IPv6 (`::ffff:127.0.0.1`).

<!-- fichier: src/lib/securite/adresses-interdites.ts -->
```ts
// src/lib/securite/adresses-interdites.ts
import "server-only";
import { BlockList, isIP } from "node:net";

// Plages qui ne mènent pas à un site public : réseau local, machine elle-même, adresses réservées.
// Sources : IANA, registres des adresses à usage spécial IPv4 et IPv6.
const INTERDITES = new BlockList();
for (const [debut, taille] of [
  ["0.0.0.0", 8], // « cette machine »
  ["10.0.0.0", 8], // réseau privé
  ["100.64.0.0", 10], // réseau partagé des opérateurs
  ["127.0.0.0", 8], // bouclage (localhost)
  ["169.254.0.0", 16], // lien local, dont 169.254.169.254 (clés des hébergeurs)
  ["172.16.0.0", 12], // réseau privé
  ["192.0.0.0", 24], // réservé
  ["192.0.2.0", 24], // documentation
  ["192.168.0.0", 16], // réseau privé
  ["198.18.0.0", 15], // essais de performance
  ["198.51.100.0", 24], // documentation
  ["203.0.113.0", 24], // documentation
  ["224.0.0.0", 4], // multidiffusion
  ["240.0.0.0", 4], // réservé, et 255.255.255.255
] as const) {
  INTERDITES.addSubnet(debut, taille, "ipv4");
}
for (const [debut, taille] of [
  ["::", 128], // non précisée
  ["::1", 128], // bouclage
  ["64:ff9b::", 96], // passerelle IPv4 (NAT64)
  ["100::", 64], // à jeter
  ["2001:db8::", 32], // documentation
  ["fc00::", 7], // réseau privé
  ["fe80::", 10], // lien local
  ["ff00::", 8], // multidiffusion
] as const) {
  INTERDITES.addSubnet(debut, taille, "ipv6");
}

/** Vrai si l'adresse IP ne mène pas à un site public (ou n'est pas une adresse IP). */
export function adresseInterdite(ip: string): boolean {
  const version = isIP(ip);
  if (version === 0) return true;
  return INTERDITES.check(ip, version === 4 ? "ipv4" : "ipv6");
}
```
