export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 30;
export const USERNAME_REGEX = new RegExp(
  `^[a-z0-9_]{${USERNAME_MIN_LENGTH},${USERNAME_MAX_LENGTH}}$`
);

export const RESERVED_USERNAMES = new Set([
  "admin",
  "administrator",
  "root",
  "system",
  "support",
  "help",
  "official",
  "staff",
  "moderator",
  "mod",
  "security",
  "api",
  "www",
  "mail",
  "email",
  "null",
  "undefined",
  "anonymous",
  "user",
  "username",
  "profile",
  "settings",
  "login",
  "signup",
  "verify",
  "verification",
  "teacher",
  "student",
  "doctor",
  "superadmin",
  "super_admin",
  "alnazir",
  "al_nazir",
  "nazir",
]);

export function normalizeUsername(value: string): string {
  return value.trim().toLowerCase();
}

export function sanitizeUsernameInput(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, USERNAME_MAX_LENGTH);
}

export function isValidUsernameFormat(username: string): boolean {
  return USERNAME_REGEX.test(normalizeUsername(username));
}

export function isReservedUsername(username: string): boolean {
  return RESERVED_USERNAMES.has(normalizeUsername(username));
}

export function isUsernameInputValid(username: string): boolean {
  const normalized = normalizeUsername(username);
  return (
    isValidUsernameFormat(normalized) && !isReservedUsername(normalized)
  );
}
