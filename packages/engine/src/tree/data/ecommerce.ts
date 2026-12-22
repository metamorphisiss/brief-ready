import type { TreeNode } from "../types";

export const ECOMMERCE_NODES: TreeNode[] = [
  {
    id: "ecom.catalogue", label: "Products to list", component: 2, topic: "Features", blocks: true,
    keywords: ["products", "product", "catalogue", "catalog", "items", "inventory list", "sku", "skus", "collection", "collections"],
    specific: "count", hours: 4,
    ask: {
      short: "How many products at launch: under 20 / 20–100 / 100+?",
      email: "Roughly how many products will you list at launch, and will that grow quickly?",
    },
  },
  {
    id: "ecom.product_fields", label: "Product details shown", component: 2, topic: "Features", blocks: false,
    parent: "ecom.catalogue",
    keywords: ["variants", "variant", "sizes", "size chart", "colours", "colors", "product description", "product details", "specifications", "specs", "reviews", "ratings", "product options"],
    specific: "mention",
    ask: {
      short: "What should each product show: sizes, colours, reviews?",
      email: "What details should each product page show (for example sizes, colours, descriptions, reviews)?",
    },
  },
  {
    id: "ecom.cart", label: "Cart", component: 2, topic: "Features", blocks: false,
    keywords: ["cart", "basket", "wishlist", "add to cart", "buy now"], specific: "mention", hours: 3,
    ask: { short: "Cart and wishlist, or buy-now only?", email: "Should customers have a cart (and a wishlist), or only a buy-now button?" },
  },
  {
    id: "ecom.checkout", label: "Checkout", component: 2, topic: "Payment", blocks: false,
    keywords: ["checkout", "check out", "order form", "place an order", "place order", "guest checkout"], specific: "mention", hours: 4,
    ask: { short: "Guest checkout, or account required?", email: "Should customers be able to check out as a guest, or must they create an account?" },
  },
  {
    id: "ecom.checkout.payment_method", label: "Payment methods at checkout", component: 2, topic: "Payment", blocks: true,
    parent: "ecom.checkout",
    keywords: ["upi", "card", "cards", "credit card", "debit card", "cod", "cash on delivery", "razorpay", "stripe", "paypal", "paytm", "net banking", "netbanking", "wallet", "wallets", "emi", "payment gateway", "online payment", "payments"],
    patterns: ["pay(?:ment)?s?\\s+(?:online|on delivery)"],
    specific: "choice",
    options: ["upi", "card", "cards", "credit card", "debit card", "cod", "cash on delivery", "razorpay", "stripe", "paypal", "paytm", "net banking", "netbanking", "wallet", "wallets", "emi"],
    hours: 4,
    ask: {
      short: "How should customers pay: UPI, cards or cash on delivery?",
      email: "Which payment methods should the order form support (for example UPI, cards, cash on delivery)?",
    },
  },
  {
    id: "ecom.shipping", label: "Shipping and delivery", component: 2, topic: "Features", blocks: true,
    keywords: ["shipping", "delivery charges", "delivery charge", "courier", "shiprocket", "delhivery", "free delivery", "free shipping", "pickup", "pin code check", "pincode", "international shipping", "ship to"],
    specific: "choice",
    options: ["shiprocket", "delhivery", "free delivery", "free shipping", "flat rate", "flat", "pickup", "pincode", "pin code", "international", "india only", "worldwide", "courier", "local delivery"],
    hours: 3,
    ask: {
      short: "Shipping: flat rate, free above an amount, or pickup only?",
      email: "How will shipping work: a flat rate, free above a certain order value, local delivery or pickup only? Which regions do you ship to?",
    },
  },
  {
    id: "ecom.taxes", label: "Taxes and invoices", component: 2, topic: "Payment", blocks: false,
    keywords: ["gst", "tax", "taxes", "vat", "invoice", "invoices", "tax invoice"], specific: "mention",
    ask: { short: "Prices with or without GST, and do you need invoices?", email: "Should prices include GST, and do customers need tax invoices?" },
  },
  {
    id: "ecom.accounts", label: "Customer accounts", component: 2, topic: "Features", blocks: false,
    keywords: ["customer accounts", "customer login", "user accounts", "login", "sign up", "signup", "guest checkout", "my account", "order history"], specific: "mention", hours: 3,
    ask: { short: "Do customers need accounts, or guest checkout only?", email: "Do customers need accounts (order history, saved addresses), or is guest checkout enough?" },
  },
  {
    id: "ecom.orders", label: "Order handling", component: 2, topic: "Features", blocks: false,
    keywords: ["order emails", "order confirmation", "order notification", "order tracking", "track order", "order management", "orders dashboard", "notifications"], specific: "mention",
    ask: { short: "How do you want to get orders: email, WhatsApp, a dashboard?", email: "How do you want to receive and manage orders (email, WhatsApp, an orders dashboard)?" },
  },
  {
    id: "ecom.admin", label: "Admin and staff", component: 2, topic: "Features", blocks: false,
    keywords: ["admin", "admin panel", "dashboard", "staff", "manage products", "add products", "update stock", "update prices"], specific: "mention", hours: 3,
    ask: { short: "Who will add products and update prices, and how often?", email: "Who will add products and update prices after launch, and how often?" },
  },
  {
    id: "ecom.inventory", label: "Stock and inventory", component: 2, topic: "Features", blocks: false,
    keywords: ["stock", "inventory", "out of stock", "sold out", "low stock", "stock count"], specific: "mention",
    ask: { short: "Should the site track stock and show 'sold out'?", email: "Should the site track stock levels and show 'sold out' automatically?" },
  },
  {
    id: "ecom.returns", label: "Returns and refunds", component: 2, topic: "Features", blocks: false,
    keywords: ["returns", "return policy", "refund", "refunds", "exchange", "exchanges", "cancellation policy", "cancellations"], specific: "mention",
    ask: { short: "What is your return and refund policy?", email: "What is your return and refund policy? I'll add it to the site and checkout." },
  },
];
