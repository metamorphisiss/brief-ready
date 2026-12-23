/** What an online shop needs. */
import type { Words } from "./types";

export const SHOP_CATALOGUE: Words = {
  words: ["products", "product", "catalogue", "catalog", "items", "inventory list", "sku", "skus", "collection", "collections"],
};

export const SHOP_PRODUCT_FIELDS: Words = {
  words: ["variants", "variant", "sizes", "size chart", "colours", "colors", "product description", "product details", "specifications", "specs", "reviews", "ratings", "product options"],
};

export const SHOP_CART: Words = {
  words: ["cart", "basket", "wishlist", "add to cart", "buy now"],
};

export const SHOP_CHECKOUT: Words = {
  words: ["checkout", "check out", "order form", "place an order", "place order", "guest checkout"],
};

export const SHOP_CHECKOUT_PAYMENT_METHOD: Words = {
  words: ["upi", "card", "cards", "credit card", "debit card", "cod", "cash on delivery", "razorpay", "stripe", "paypal", "paytm", "net banking", "netbanking", "wallet", "wallets", "emi", "payment gateway", "online payment", "payments"],
  patterns: ["pay(?:ment)?s?\\s+(?:online|on delivery)"],
};

export const SHOP_CHECKOUT_PAYMENT_METHOD_ANSWERS = ["upi", "card", "cards", "credit card", "debit card", "cod", "cash on delivery", "razorpay", "stripe", "paypal", "paytm", "net banking", "netbanking", "wallet", "wallets", "emi"];

export const SHOP_SHIPPING: Words = {
  words: ["shipping", "delivery charges", "delivery charge", "courier", "shiprocket", "delhivery", "free delivery", "free shipping", "pickup", "pin code check", "pincode", "international shipping", "ship to"],
};

export const SHOP_SHIPPING_ANSWERS = ["shiprocket", "delhivery", "free delivery", "free shipping", "flat rate", "flat", "pickup", "pincode", "pin code", "international", "india only", "worldwide", "courier", "local delivery"];

export const SHOP_TAXES: Words = {
  words: ["gst", "tax", "taxes", "vat", "invoice", "invoices", "tax invoice"],
};

export const SHOP_ACCOUNTS: Words = {
  words: ["customer accounts", "customer login", "user accounts", "login", "sign up", "signup", "guest checkout", "my account", "order history"],
};

export const SHOP_ORDERS: Words = {
  words: ["order emails", "order confirmation", "order notification", "order tracking", "track order", "order management", "orders dashboard", "notifications"],
};

export const SHOP_ADMIN: Words = {
  words: ["admin", "admin panel", "dashboard", "staff", "manage products", "add products", "update stock", "update prices"],
};

export const SHOP_INVENTORY: Words = {
  words: ["stock", "inventory", "out of stock", "sold out", "low stock", "stock count"],
};

export const SHOP_RETURNS: Words = {
  words: ["returns", "return policy", "refund", "refunds", "exchange", "exchanges", "cancellation policy", "cancellations"],
};
