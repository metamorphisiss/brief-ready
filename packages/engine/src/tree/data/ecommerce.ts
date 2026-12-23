import type { TreeNode } from "../types";
import { SHOP_ACCOUNTS, SHOP_ADMIN, SHOP_CART, SHOP_CATALOGUE, SHOP_CHECKOUT, SHOP_CHECKOUT_PAYMENT_METHOD, SHOP_CHECKOUT_PAYMENT_METHOD_ANSWERS, SHOP_INVENTORY, SHOP_ORDERS, SHOP_PRODUCT_FIELDS, SHOP_RETURNS, SHOP_SHIPPING, SHOP_SHIPPING_ANSWERS, SHOP_TAXES } from "../words/shop";

export const ECOMMERCE_NODES: TreeNode[] = [
  {
    id: "ecom.catalogue", label: "Products to list", component: 2, topic: "Features", blocks: true,
    keywords: SHOP_CATALOGUE.words, patterns: SHOP_CATALOGUE.patterns,
    specific: "count", hours: 4,
    ask: {
      short: "How many products at launch: under 20 / 20–100 / 100+?",
      email: "Roughly how many products will you list at launch, and will that grow quickly?",
    },
  },
  {
    id: "ecom.product_fields", label: "Product details shown", component: 2, topic: "Features", blocks: false,
    parent: "ecom.catalogue",
    keywords: SHOP_PRODUCT_FIELDS.words, patterns: SHOP_PRODUCT_FIELDS.patterns,
    specific: "mention",
    ask: {
      short: "What should each product show: sizes, colours, reviews?",
      email: "What details should each product page show (for example sizes, colours, descriptions, reviews)?",
    },
  },
  {
    id: "ecom.cart", label: "Cart", component: 2, topic: "Features", blocks: false,
    keywords: SHOP_CART.words, patterns: SHOP_CART.patterns, specific: "mention", hours: 3,
    ask: { short: "Cart and wishlist, or buy-now only?", email: "Should customers have a cart (and a wishlist), or only a buy-now button?" },
  },
  {
    id: "ecom.checkout", label: "Checkout", component: 2, topic: "Payment", blocks: false,
    keywords: SHOP_CHECKOUT.words, patterns: SHOP_CHECKOUT.patterns, specific: "mention", hours: 4,
    ask: { short: "Guest checkout, or account required?", email: "Should customers be able to check out as a guest, or must they create an account?" },
  },
  {
    id: "ecom.checkout.payment_method", label: "Payment methods at checkout", component: 2, topic: "Payment", blocks: true,
    parent: "ecom.checkout",
    keywords: SHOP_CHECKOUT_PAYMENT_METHOD.words, patterns: SHOP_CHECKOUT_PAYMENT_METHOD.patterns,
    specific: "choice",
    options: SHOP_CHECKOUT_PAYMENT_METHOD_ANSWERS,
    hours: 4,
    ask: {
      short: "How should customers pay: UPI, cards or cash on delivery?",
      email: "Which payment methods should the order form support (for example UPI, cards, cash on delivery)?",
    },
  },
  {
    id: "ecom.shipping", label: "Shipping and delivery", component: 2, topic: "Features", blocks: true,
    keywords: SHOP_SHIPPING.words, patterns: SHOP_SHIPPING.patterns,
    specific: "choice",
    options: SHOP_SHIPPING_ANSWERS,
    hours: 3,
    ask: {
      short: "Shipping: flat rate, free above an amount, or pickup only?",
      email: "How will shipping work: a flat rate, free above a certain order value, local delivery or pickup only? Which regions do you ship to?",
    },
  },
  {
    id: "ecom.taxes", label: "Taxes and invoices", component: 2, topic: "Payment", blocks: false,
    keywords: SHOP_TAXES.words, patterns: SHOP_TAXES.patterns, specific: "mention",
    ask: { short: "Prices with or without GST, and do you need invoices?", email: "Should prices include GST, and do customers need tax invoices?" },
  },
  {
    id: "ecom.accounts", label: "Customer accounts", component: 2, topic: "Features", blocks: false,
    keywords: SHOP_ACCOUNTS.words, patterns: SHOP_ACCOUNTS.patterns, specific: "mention", hours: 3,
    ask: { short: "Do customers need accounts, or guest checkout only?", email: "Do customers need accounts (order history, saved addresses), or is guest checkout enough?" },
  },
  {
    id: "ecom.orders", label: "Order handling", component: 2, topic: "Features", blocks: false,
    keywords: SHOP_ORDERS.words, patterns: SHOP_ORDERS.patterns, specific: "mention",
    ask: { short: "How do you want to get orders: email, WhatsApp, a dashboard?", email: "How do you want to receive and manage orders (email, WhatsApp, an orders dashboard)?" },
  },
  {
    id: "ecom.admin", label: "Admin and staff", component: 2, topic: "Features", blocks: false,
    keywords: SHOP_ADMIN.words, patterns: SHOP_ADMIN.patterns, specific: "mention", hours: 3,
    ask: { short: "Who will add products and update prices, and how often?", email: "Who will add products and update prices after launch, and how often?" },
  },
  {
    id: "ecom.inventory", label: "Stock and inventory", component: 2, topic: "Features", blocks: false,
    keywords: SHOP_INVENTORY.words, patterns: SHOP_INVENTORY.patterns, specific: "mention",
    ask: { short: "Should the site track stock and show 'sold out'?", email: "Should the site track stock levels and show 'sold out' automatically?" },
  },
  {
    id: "ecom.returns", label: "Returns and refunds", component: 2, topic: "Features", blocks: false,
    keywords: SHOP_RETURNS.words, patterns: SHOP_RETURNS.patterns, specific: "mention",
    ask: { short: "What is your return and refund policy?", email: "What is your return and refund policy? I'll add it to the site and checkout." },
  },
];
