# Automatic speed check

Once the budget is written in « Budget » of `docs/performance.md`. Syntax: official documentation of the CI provider named in « Hébergement et mise en ligne ».

`pulse-aidd perf installer` copies the measurement script to `scripts/perf.js` in the project; CI calls it with `node scripts/perf.js`. Two ways, the user chooses:

- **Every week, on the live site (« Recommandé »)**: a scheduled job that can also be started by hand; Node.js LTS; `node scripts/perf.js mesurer <adresse du site> --pages docs/performance.md --source psi --passages 3 --json mesure.json`, then `node scripts/perf.js budget mesure.json docs/performance.md`; `mesure.json` kept as an artifact of the run. The key goes into the repository secrets under the name `PULSE_PSI_CLE`, entered by the user. An exceeded budget fails the job and the provider sends an e-mail; merges stay free.
- **On every pull request**: install, build, serve the build in production mode in the background, wait until it responds, then `node scripts/perf.js mesurer http://localhost:<port> --pages docs/performance.md --source local --passages 3 --json mesure.json` and `budget`. The CI machine differs from the user's: start in informative mode (this step's failure leaves CI green), then make the step blocking once the figures are stable. Keep `--source local`: preview addresses, often protected, are out of reach of PageSpeed Insights.
