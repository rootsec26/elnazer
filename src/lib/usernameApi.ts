import { supabase } from "./supabase";
import { normalizeUsername } from "./username";

export type UsernameErrorCode =
  | "invalid_username"
  | "reserved_username"
  | "username_taken"
  | "username_cooldown"
  | "username_too_different"
  | "unauthorized"
  | "unknown";

export class UsernameApiError extends Error {
  code: UsernameErrorCode;
  daysRemaining?: number;

  constructor(code: UsernameErrorCode, message?: string, daysRemaining?: number) {
    super(message || code);
    this.name = "UsernameApiError";
    this.code = code;
    this.daysRemaining = daysRemaining;
  }
}

function toUsernameErrorCode(value: unknown): UsernameErrorCode {
  return value === "invalid_username" ||
    value === "reserved_username" ||
    value === "username_taken" ||
    value === "username_cooldown" ||
    value === "username_too_different" ||
    value === "unauthorized"
    ? value
    : "unknown";
}

export async function checkUsernameAvailability(
  username: string
): Promise<boolean> {
  const normalized = normalizeUsername(username);
  if (!normalized) return false;

  const { data, error } = await supabase.rpc("is_username_available", {
    p_username: normalized,
  });

  if (error) throw error;
  return data === true;
}

export async function setMyUsername(username: string): Promise<string> {
  const normalized = normalizeUsername(username);
  const { data, error } = await supabase.rpc("set_my_username", {
    p_username: normalized,
  });

  if (error) throw error;

  if (data?.success === false) {
    const code = toUsernameErrorCode(data?.error);
    const days = typeof data?.days_remaining === "number" ? data.days_remaining : undefined;
    throw new UsernameApiError(code, undefined, days);
  }

  const savedUsername = typeof data?.username === "string" ? data.username : normalized;
  return savedUsername;
}
