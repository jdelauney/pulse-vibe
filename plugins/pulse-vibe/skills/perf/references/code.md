# Code speed

For `/pulse:perf code` and the `pulse:perf-auditor` agent: a precise part of the code (a function, a query, an action, a computation, memory). The loading speed of a page stays with `/pulse:perf mesurer`.

Rule: **no optimization without a baseline measurement** (no cache, no memoization, no smarter algorithm).

## 1. The procedure

1. **The metric**: what is slow, in one sentence from the user (« la liste des factures met 3 secondes à s'afficher »), translated into a measurement: time of a function or action, query duration, number of queries per screen, memory, weight of the code sent to the browser, reaction time to a click. The goal comes from the spec when it gives one (« en moins de 500 ms »), otherwise from the user.
2. **The baseline**: on realistic data (the volume expected in a year, not three rows), at least 5 measurements after a warm-up one; keep the **median** and the spread. Write the protocol (command, data, machine) so it can be replayed identically.
3. **The bottleneck**: the place that takes the time, found by measuring (profiling, timing per step, query execution plan).
4. **One optimization at a time**, the simplest that targets the bottleneck, with the expected gain.
5. **The measurement after**, same protocol, and the project's tests still green.
6. **The report**: before, after, gain, in figures (medians and spreads).

## 2. The threshold

An optimization that makes the code harder to read or change (cache to invalidate, duplicated code, more complicated algorithm) is kept only if the gain reaches **20% of the metric, or 50 ms on a user action**. Below that, remove it and say so in the report. An optimization that simplifies the code, or leaves it as simple, is kept as long as it slows nothing down.

A gain smaller than the spread between measurements is « dans le bruit »: it does not count; measure again with more runs.

## 3. Frequent bottlenecks

| Measured sign | Frequent cause | Simple version |
|---|---|---|
| One query per list item | queries in a loop (N+1) | a single query with a join, or a batched read |
| Slow query on a large table | filtered or sorted column without an index | an index on that column, checked with the execution plan |
| Time quadruples when data doubles | nested loop (array search on each turn) | a lookup table (`Map`, `Set`) built once |
| Same computation redone for each display or call | result recomputed with unchanged inputs | computation moved out of the loop; a cache only if the measurement calls for it |
| Network calls waiting for each other without reason | serial `await` of independent calls | calls started together, then awaited together |
| Memory grows with each action | listener or timer never removed, list that accumulates | removal at the end, bounded size |

## 4. The report

`docs/performance/code-<AAAA-MM-JJ>.md` (suffix `-2` if the file exists):

```
# Vitesse du code – <ce qui est mesuré> – <date>

**Verdict** : <✅ gardée | ↩️ retirée (sous le seuil) | ⏸ aucune optimisation utile>
**Métrique** : <…> · **Objectif** : <…, ou « aucun »> · **Protocole** : <commande, données, machine, n mesures>

| Mesure | Médiane | Écart |
|---|---|---|
| Avant | | |
| Après | | |

**Goulot** : <où, et la mesure qui le montre> · **Optimisation** : <une seule, et ce qu'elle change dans le code> · **Gain** : <x % / x ms> · **Seuil** : 20 % ou 50 ms
```
