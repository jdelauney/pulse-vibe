### 17. Try Turnstile

Cloudflare provides test keys (https://developers.cloudflare.com/turnstile/troubleshooting/testing/). Write in `.env` the "always passes" test site key and secret key, then open `/contact`: the widget appears, the button becomes active, the submission succeeds. With the "always fails" test secret key, the submission shows « La vérification anti-robot a échoué. Réessayez dans un instant. ». Then put the real keys back.

Online, on Vercel: enter `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY`, with the real keys in Production and the test keys in Preview (a preview runs under an address other than `SITE_URL`: real keys would refuse each submission there). On a server: enter the two real keys in its `.env`. Docker hosting: also add `NEXT_PUBLIC_TURNSTILE_SITE_KEY` next to `SITE_URL`, in `Dockerfile` (`ARG` and `ENV`, build stage) and in `build.args` of `compose.production.yml`. Then redeploy: the site key is read at build time.

