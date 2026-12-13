const DEFAULT_WHATSAPP_NUMBER = "919483749415";
const DEFAULT_SUPPORT_EMAIL = "support@rivaazofficial.com";
const DEFAULT_BUSINESS_LOCATION = "Karnataka, India";

function readClientEnv(key: string): string {
  if (typeof import.meta === "undefined") return "";
  const env = import.meta.env as Record<string, string | boolean | undefined> | undefined;
  const val = env?.[key];
  return typeof val === "string" ? val.trim() : "";
}

export function getWhatsappPhoneDigits(): string {
  const rawNumber = readClientEnv("VITE_WHATSAPP_NUMBER") || DEFAULT_WHATSAPP_NUMBER;
  const cleanDigits = rawNumber.replace(/\D/g, "");
  return cleanDigits.length === 10 ? `91${cleanDigits}` : cleanDigits;
}

export function getFormattedWhatsappPhone(): string {
  const digits = getWhatsappPhoneDigits();
  if (digits.startsWith("91") && digits.length === 12) {
    return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  }
  return `+${digits}`;
}

export function buildWhatsappUrl(message: string): string {
  return `https://wa.me/${getWhatsappPhoneDigits()}?text=${encodeURIComponent(message)}`;
}

export function getSupportEmail(): string {
  return readClientEnv("VITE_SUPPORT_EMAIL") || DEFAULT_SUPPORT_EMAIL;
}

export function getBusinessLocation(): string {
  return readClientEnv("VITE_BUSINESS_LOCATION") || DEFAULT_BUSINESS_LOCATION;
}
