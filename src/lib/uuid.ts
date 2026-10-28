const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Returns true only for a well-formed UUID string (v1-v5 shape).
 * Numeric ids (e.g. "39") and empty strings return false.
 */
export function isValidUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_REGEX.test(value.trim());
}

/**
 * Normalizes a value before sending it to a UUID column.
 * Invalid values (numbers, numeric strings, "", null, undefined) become null.
 */
export function toUuidOrNull(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return UUID_REGEX.test(trimmed) ? trimmed : null;
}

/**
 * Resolves the UUID that must be stored in columns referencing a unit
 * (e.g. `quizzes.unit_id`).
 *
 * The live `units` table has an INTEGER `id` (e.g. 39) plus a UUID
 * `uuid_id`. Sending the integer id to a UUID column is what caused
 * `invalid input syntax for type uuid: "39"`, so the UUID is preferred and
 * numeric ids are rejected.
 */
export function resolveUnitUuid(
  unit: { id?: unknown; uuid_id?: unknown } | null | undefined,
): string | null {
  if (!unit) return null;
  return toUuidOrNull(unit.uuid_id) || toUuidOrNull(unit.id);
}
