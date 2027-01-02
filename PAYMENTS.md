# Payments and checkout configuration

## Current checkout state

The storefront is a static GitHub Pages site. Product prices are maintained in `products.json` in GBP. The browser cart and checkout totals are display-only: the PayPal Worker reloads the trusted catalogue, validates product IDs, colours, sizes and quantities, and calculates the amount and UK delivery charge on the server.

This branch adds a separate **PayPal Sandbox-only** Cloudflare Worker backed by D1. It creates PayPal orders, captures them server-side, checks PayPal's completed status and captured GBP amount, and stores idempotent order records. It does not use the previous browser-side PayPal flow or the existing Stripe Worker. **Live payments cannot be activated by this code**: the Worker only calls PayPal's Sandbox API and rejects any environment other than `sandbox`.

Existing UK delivery remains £4.95 below a £75 merchandise subtotal and complimentary at £75 or more. Prices and delivery rules are not changed here.

## PayPal Sandbox setup

These steps require access to the Cloudflare account and a PayPal Developer account. Do not send credentials in chat, commit them, or put the PayPal secret in the website.

1. In PayPal Developer, create a REST app under **Sandbox** and note its Sandbox client ID and secret. Create/use a Sandbox buyer account to test checkout.
2. Install/authenticate Wrangler for the Cloudflare account that will host the Worker. From `workers/paypal-checkout`, create a D1 database:

   ```sh
   wrangler d1 create warda-paypal-orders
   ```

   Put the returned database ID in `wrangler.toml` in place of `REPLACE_WITH_D1_DATABASE_ID`.
3. Apply the schema and store the Sandbox credentials as encrypted Worker secrets:

   ```sh
   wrangler d1 migrations apply warda-paypal-orders --remote
   wrangler secret put PAYPAL_CLIENT_ID
   wrangler secret put PAYPAL_CLIENT_SECRET
   wrangler deploy
   ```

   Enter the Sandbox app values only when Wrangler prompts. Keep `PAYPAL_ENV = "sandbox"` in the Worker configuration.
4. Copy the `workers.dev` URL reported by Wrangler. In `checkout.html`, set the empty `paypal-api-url` meta tag to that HTTPS URL, then publish the site through the normal reviewed GitHub Pages change. Do not add the URL's account secret or any PayPal secret to the page.
5. Complete a Sandbox purchase using a Sandbox buyer account. Verify success, cancellation, failed/declined payment, refresh/retry behavior and duplicate submissions. Confirm only a server-verified completed Sandbox capture is recorded as paid. The site displays a Sandbox warning and does not represent a Sandbox purchase as a real sale.

The Worker allows the custom domain, its `www` origin, and this repository's GitHub Pages origin. If the Pages account/repository path changes, update `ALLOWED_ORIGINS` to the exact origin (scheme and host only) and redeploy. Do not use a wildcard. Consider adding Cloudflare rate limiting for the public order-creation route before exposing it broadly.

## Data and operational responsibilities

The D1 database stores the order ID, selected product variants and quantities, total, delivery/contact details, capture reference and timestamps. Restrict Cloudflare account access and establish a business-appropriate retention/deletion policy for customer data before real sales. This Worker does not send order emails, reserve stock, provide an order-management interface or fulfill orders; these need a separately reviewed operational process.

The order route calculates prices and delivery from the live `products.json`, rejects an estimate that differs from the server total, validates UK delivery details, and sends only GBP amounts to PayPal. A payment is marked paid only after the Worker retrieves and verifies PayPal's completed order and capture amount. Retries for the same attempt use the same PayPal request ID and D1 order record. A pending verification can be retried in the same browser tab; abandoned or ambiguous attempts may require manual investigation. These protections do not prevent a buyer deliberately starting a new checkout in another tab or device.

## Live payments

**Live mode is not enabled or approved.** Do not change credentials or API hosts to live, modify the sandbox-only guard, or advertise live checkout until Sandbox tests pass and the owner explicitly approves a separate live-mode change. A production launch also requires a reviewed fulfillment and customer-data retention process. No PayPal webhooks are configured; capture status is verified directly with PayPal's server API.

The former Stripe Worker endpoint is not called by this PayPal checkout. Its code and account configuration are outside this repository and have not been verified.

## Prices and currency

Update a product's GBP selling price in `products.json`; do not use prices submitted by the browser as authoritative. The site's other-currency displays are approximate and informational. Checkout is always charged in GBP. Delivery prices and the free-delivery threshold remain unchanged in the Worker and storefront.
