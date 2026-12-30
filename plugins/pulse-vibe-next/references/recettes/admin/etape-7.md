### 7. Try it

1. Put the user's address in `ADMIN_EMAILS` of `.env.local`, then restart `npm run dev`.
2. Sign in with this account (verified address) and open `/admin`: « Administration » appears.
3. Sign in with another account and open `/admin`: the « introuvable » page appears.
4. Run `npm test`.
5. Start Mailpit, add `admin@pulse-e2e.test` to `ADMIN_EMAILS` of `.env.local`, then run `npx playwright test e2e/admin.spec.ts`.

