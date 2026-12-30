### 13. Go live (still in test mode)

In the Stripe dashboard, test mode, create a webhook destination to `https://<adresse du site>/api/stripe/webhook`, with the events `checkout.session.completed` and `checkout.session.async_payment_succeeded`. Enter at the host (Vercel, or the server's `.env`) `STRIPE_SECRET_KEY` and the secret `whsec_…` **of this destination**, different from the local one, then redeploy.

