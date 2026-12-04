import { supabase } from "./supabase";

export interface StudentModeratorStatus {
  is_moderator: boolean;
  request_pending: boolean;
}

export class ModeratorRequestError extends Error {
  code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

function unwrap(data: unknown): Record<string, unknown> {
  const obj = data as Record<string, unknown> | null;
  if (!obj || obj.success !== true) {
    throw new ModeratorRequestError(String(obj?.error ?? "unknown"));
  }
  return obj;
}

export async function getStudentModeratorStatus(): Promise<StudentModeratorStatus> {
  const { data, error } = await supabase.rpc("student_moderator_status");
  if (error) throw new ModeratorRequestError(error.message);
  const res = unwrap(data);
  return {
    is_moderator: Boolean(res.is_moderator),
    request_pending: Boolean(res.request_pending),
  };
}

export async function requestStudentModerator(): Promise<void> {
  const { data, error } = await supabase.rpc("student_request_moderator");
  if (error) throw new ModeratorRequestError(error.message);
  unwrap(data);
}

export async function cancelStudentModeratorRequest(): Promise<void> {
  const { data, error } = await supabase.rpc("student_cancel_moderator_request");
  if (error) throw new ModeratorRequestError(error.message);
  unwrap(data);
}

export async function dismissModeratorRequest(userId: string): Promise<void> {
  const { data, error } = await supabase.rpc("admin_dismiss_moderator_request", {
    p_user_id: userId,
  });
  if (error) throw new ModeratorRequestError(error.message);
  unwrap(data);
}
