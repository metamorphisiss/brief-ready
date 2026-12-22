import type { SourceType } from "@/lib/engine";

export const SOURCE_LABEL: Record<SourceType, string> = {
  whatsapp: "WhatsApp chat",
  email: "Email",
  plain: "Plain text",
  notes: "My notes",
};

export const TYPE_LABEL = { informational: "Informational website", ecommerce: "E-commerce" } as const;

export const MAX_PASTE = 20000;
