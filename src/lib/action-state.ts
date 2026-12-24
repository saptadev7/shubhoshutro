export type ActionState = {
  ok: boolean;
  message?: string;
  code?: string;
  fieldErrors?: Record<string, string>;
} | null;

export function actionError(code: string, message?: string, fieldErrors?: Record<string, string>): ActionState {
  return { ok: false, code, message, fieldErrors };
}

export function actionSuccess(message?: string): ActionState {
  return { ok: true, message };
}
