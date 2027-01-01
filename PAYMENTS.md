# Payments and checkout configuration

## Current behaviour

The storefront is a static GitHub Pages site. Product prices are defined once in `products.json` as GBP `price` values. The browser cart persists product IDs, selected variants, and quantities in `localStorage`; displayed totals are informational only. The checkout page reloads the catalogue and calculates the GBP estimate from that catalogue, not a client-submitted price.

Live payments are **not enabled**. Checkout submits only when `window.WARDA_STRIPE_SANDBOX === true`, and then only accepts a Stripe Checkout session when the server explicitly returns `sandbox: true`. A successful return is shown as a sandbox verification, never as a live order. The current Stripe Worker URL is `https://warda-stripe-checkout.a-huis2580.workers.dev`; its availability and configuration could not be verified from this environment. The storefront deliberately does not enable checkout just because a Worker responds.

The previous browser-side PayPal order creation and capture has been removed. Browser-created PayPal orders cannot enforce trusted prices, shipping, stock or duplicate-order protection and must not be used for real sales.

## Required production architecture

Before accepting customer payments, deploy a trusted backend (for example, the existing Stripe Worker) that:

1. Accepts product IDs, variant selections, quantities and validated shipping/contact details only.
2. Loads current prices and availability from a trusted catalogue, validates requested variants and calculates delivery and totals server-side.
3. Creates the provider checkout session/order using secret credentials stored only in server-side environment secrets.
4. Confirms payment from a verified provider webhook or server-side status lookup before creating/marking any order paid; handle retries idempotently.
5. Returns only a provider-hosted checkout URL and a non-sensitive session reference to this site.

Do not expose Stripe secret keys, PayPal client secrets, webhook signing secrets or other credentials in this public repository. GitHub Pages cannot securely host payment secrets or implement trusted order creation itself.

## Stripe configuration checklist

- Configure the Worker with Stripe **test-mode** secret key and webhook signing secret as encrypted server secrets.
- Implement `/api/create-checkout-session` and `/api/checkout-status` against server-owned prices; accept only the configured custom-domain and GitHub Pages return origins.
- Return `sandbox: true` only when test mode is positively confirmed server-side. Verify the hosted checkout URL is `https://checkout.stripe.com`.
- Set `window.WARDA_STRIPE_SANDBOX = true` in a separately reviewed site configuration only after the backend is verified end to end in test mode.
- Test success, cancellation, failed payments, repeated webhooks, mismatched amounts, and duplicate submissions. Do not set a live key or enable live mode without the owner's explicit approval.

## PayPal

No PayPal payment flow is active. To restore PayPal, implement the same trusted server-side create-order, capture and webhook/status-verification flow using PayPal Sandbox credentials first. Add credentials only to the backend environment, test cancellation/failure/success and idempotency, then seek explicit approval before changing to live credentials. PayPal account configuration cannot be diagnosed from the repository alone; confirm that the REST app is enabled for the correct Sandbox/Live environment and that its account is permitted to receive payments.

## Prices, currency and delivery

Edit `price` in `products.json` to update a product's GBP price; no prices are inferred or defaulted in code. The browser currently offers approximate display conversions using fixed rates in `bag.js`; they are labelled approximate and never determine the checkout amount. Review or remove those display-only rates before launch if they become misleading. Existing UK delivery remains £4.95 below £75 and complimentary at £75 or more; change it only with business approval and keep the same rule in the trusted backend.
