### 11. Receive webhooks locally

In a second terminal, while `npm run dev` runs:

```
stripe listen --forward-to localhost:3000/api/stripe/webhook --events checkout.session.completed,checkout.session.async_payment_succeeded
```

The CLI shows `Ready! Your webhook signing secret is 'whsec_…'`. The user copies this secret themselves into `STRIPE_WEBHOOK_SECRET` of `.env`, then restarts `npm run dev`.

