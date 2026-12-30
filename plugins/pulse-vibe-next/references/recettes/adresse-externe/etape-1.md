### 1. The forbidden addresses

An address given by a user (link preview, image import, RSS feed) can target **the server's own network**: `http://localhost:5432`, a router's administration console, or `http://169.254.169.254/`, where a host keeps the machine's keys. The server would read these addresses for that user: this is an **SSRF** (server-side request forgery).

A site's name is not enough to judge: `interne.exemple.fr` can point to `10.0.0.5`, and a name can change address between two resolutions. So the rule judges **the obtained IP address**, right before the connection.

Node's `net.BlockList` also recognizes an IPv4 address written in IPv6 (`::ffff:127.0.0.1`); short forms (`http://2130706433/`) are normalized to `127.0.0.1` before the check.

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
