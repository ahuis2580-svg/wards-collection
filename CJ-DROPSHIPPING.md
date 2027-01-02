# Preparing the CJdropshipping connection

## What is connected

The scheduled GitHub Actions workflow verifies configured CJ variant SKUs using the server-side `CJ_API_KEY` GitHub Actions secret. `cj-sync-config.json` currently maps one scarf (SS-10); it does not imply that other products are supplied by CJ. `cj-verification.json` is the latest committed verification report, not a live stock report.

Verification does not check or reserve inventory, create supplier orders, send customer addresses to CJ, purchase products, update tracking, or enable customer payments. Existing catalogue prices, colours, sizes, descriptions and images are preserved when an existing product is verified. For a new product, its catalogue data and retail price must be explicitly provided and approved in a reviewed change.

## Map products and variants

1. In CJ, identify the exact supplier product and its SKU for **every** Warda colour and size you want CJ to fulfil. Confirm the item, measurements, images, availability and destination with CJ. Do not assume the website's existing products match a supplier product.
2. On a separate branch, add the Warda product ID, CJ product ID or product SKU, and a mapping in `cj-sync-config.json`. For products with more than one size use:

   ```json
   {
     "id": "YOUR_EXISTING_PRODUCT_ID",
     "cj": {
       "productId": "YOUR_CJ_PRODUCT_ID",
       "productSku": "YOUR_CJ_PRODUCT_SKU",
       "variantsByColorAndSize": {
         "COLOUR_AS_SHOWN_ON_WARDA": {
           "SIZE_AS_SHOWN_ON_WARDA": "YOUR_CJ_VARIANT_SKU"
         }
       }
     }
   }
   ```

   These are placeholders, not actual products or prices. Include each colour and size combination shown on the Warda product; the script rejects missing and duplicate SKUs. The existing `variantsByColor` format remains supported for products with exactly one size.
3. Configure `CJ_API_KEY` in GitHub **Settings → Secrets and variables → Actions** if it is not already configured. Never put it in this repository or share it in chat. Repository permissions may prevent others from viewing whether the secret exists.
4. With the secret supplied securely in your local environment, run `node scripts/sync-cj-products.mjs --dry-run`. It checks mappings with CJ without changing the catalogue or report, and exits with an error on unmatched variants. Do not paste credentials into commands, logs or pull requests. Alternatively, review and merge the configuration, then run **Sync CJdropshipping Products** in GitHub Actions.
5. Review the workflow result and `cj-verification.json`. It records the SKU match and whether CJ returned a variant ID; it does not record stock or prove that supplier products are suitable for sale. A failed workflow does not commit its updated report, so the existing report and `cjVerified` fields may be stale. Do not rely on them until the workflow has succeeded again.

The workflow runs daily and can also be started manually. It commits only the catalogue and verification report. The catalogue's GBP `price` remains the selling-price source; the CJ script does not use CJ wholesale prices to set it.

## Before taking real orders

This preparation is not a complete supplier integration. A separate, reviewed backend must check current inventory and shipping options, securely store and route verified paid orders to the correct supplier variant, prevent duplicate submissions, reconcile failures, and import tracking. Decide how to handle orders containing products from multiple suppliers. Test the complete lifecycle with CJ's available test facilities before enabling any supplier order submission; supplier orders and payments can have financial consequences.

The PayPal Worker is Sandbox-only and customer checkout is unconfigured by default; see `PAYMENTS.md`. Confirm delivery prices, times, returns, taxes and customer-data handling with the supplier and business owner before launch. Do not enable live customer payments or automatic supplier orders without the owner's explicit approval.

CJ documentation: https://developers.cjdropshipping.com/en/api/start/development.html
