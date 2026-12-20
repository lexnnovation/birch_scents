/**
 * The shop's WhatsApp number: digits only, country code first, no plus sign
 * (024 123 4567 becomes "233241234567"). While it is empty, no WhatsApp link
 * shows anywhere on the site.
 */
export const WHATSAPP_NUMBER = "233244837799";

const GREETING = "Hello Birchscents, I have a question.";

/** Opens a chat with the shop, or null until a number is set. */
export const WHATSAPP_URL: string | null = WHATSAPP_NUMBER
  ? `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(GREETING)}`
  : null;
