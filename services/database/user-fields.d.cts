export function normalizeName(value: unknown): string | null;
export function normalizePhone(value: unknown): string | null;
export function googleHistory(user: { googleloginyn?: unknown; has_signed_in_with_google?: unknown }): {
  googleloginyn: "Y" | "N";
  has_signed_in_with_google: boolean;
};
