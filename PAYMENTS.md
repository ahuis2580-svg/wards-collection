# Storefront payments and configuration

The storefront includes client-side product browsing, a localStorage shopping bag, currency display, and PayPal JS SDK checkout. Product prices are stored in GBP. Add a numeric `price` field to each `products.json` entry to replace the temporary category-based GBP defaults currently used for products without a price.

Currency conversion uses static approximate GBP exchange rates in `bag.js`; review and update the rates in the `currencies` object before launch, or connect a trusted exchange-rate service. The currency choice and bag persist in browser localStorage.

Set `window.PAYPAL_CLIENT_ID` (or the `paypal-client-id` meta tag in `checkout.html`) to the PayPal app client ID for the environment. The default `sb` value is PayPal's sandbox fallback. The SDK enables `card,paylater`; PayPal controls regional and account eligibility for those funding buttons. This static Pages implementation creates and captures orders in the browser as requested and is suitable for a demo only. A real production store must move order creation/capture and amount validation to a trusted server, and must never treat browser-submitted price, shipping, or item details as authoritative.
