# The speed budget (`/pulse:perf suivre`)

A budget sets limits on **measurements**, not on the score alone, which mixes five of them. Record it in the « Budget » section of `docs/performance.md`, a `| Mesure | Limite |` table read by `pulse-aidd perf budget`:

| « Mesure » | Proposed starting limit | Accepted units |
|---|---|---|
| LCP | 2,5 s | `s`, `ms` |
| CLS | 0,1 | no unit |
| TBT | 200 ms | `s`, `ms` |
| Poids | the current measurement rounded up, 2 Mo at most | `Ko`, `Mo` |
| Requêtes | the current measurement plus 10 | no unit |
| Score | 90 (minimum) | no unit |

Recognized « Mesure » values: LCP, CLS, TBT, FCP, SI, TTFB, Poids, Requêtes, Score. An empty limit (« — ») is ignored. `pulse-aidd perf budget <mesure.json> docs/performance.md` exits with code 1 if a median exceeds its limit, which fails a CI job.
