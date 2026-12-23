/** Is this a shop (products and a checkout) or a site that describes a business? */
export const SHOP_PHRASES =
  /\b(?:online (?:store|shop)|web ?shop|e-?commerce|sell (?:[a-z']+ ){0,3}online|sell (?:products|things)|add to cart|shopping cart|checkout|(?:customers?|people|visitors?) (?:[a-z]+ ){0,4}buy (?:[a-z']+ ){0,3}(?:from|on|through) (?:(?:the|our|my) )?(?:web)?site)\b/i;

/** Softer hints: three of these together also mean a shop. */
export const SHOP_HINTS = ["shop", "store", "cart", "products", "product", "catalogue", "catalog", "inventory", "orders", "delivery"];
