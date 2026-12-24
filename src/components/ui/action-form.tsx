"use client";

import { useActionState, useEffect, useRef, type ReactNode } from "react";
import { toast } from "sonner";
import type { ActionState } from "@/lib/action-state";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { SubmitButton, type SubmitButtonProps } from "./submit-button";

export type ServerFormAction = (state: ActionState, formData: FormData) => Promise<ActionState>;

export function resolveActionText(
  state: ActionState,
  messages: Record<string, string> | undefined,
  fallback: { success: string; error: string },
): string | null {
  if (!state) return null;
  const key = state.message ?? state.code ?? "";
  const mapped = key ? messages?.[key] : undefined;
  if (mapped) return mapped;
  if (state.ok) return state.message && !/^[a-z0-9_]+$/.test(state.message) ? state.message : fallback.success;
  return state.message && !/^[a-z0-9_]+$/.test(state.message) ? state.message : fallback.error;
}

/**
 * Progressive-enhancement wrapper around a server action: handles pending state,
 * toast feedback and an optional inline status line. `messages` maps server
 * result codes (e.g. "interest_accepted") to localised copy.
 */
export function ActionForm({
  action,
  messages,
  children,
  className,
  showInline = false,
  successToast = true,
  errorToast = true,
}: {
  action: ServerFormAction;
  messages?: Record<string, string>;
  children: ReactNode;
  className?: string;
  showInline?: boolean;
  successToast?: boolean;
  errorToast?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const { t } = useI18n();
  const lastState = useRef<ActionState>(null);
  const text = resolveActionText(state, messages, {
    success: t.common.success,
    error: t.common.error,
  });

  useEffect(() => {
    if (!state || state === lastState.current) return;
    lastState.current = state;
    const message = resolveActionText(state, messages, {
      success: t.common.success,
      error: t.common.error,
    });
    if (state.ok) {
      if (successToast && message) toast.success(message);
    } else if (errorToast) {
      toast.error(message ?? t.common.error);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <form action={formAction} className={className} data-pending={pending ? "true" : undefined}>
      {children}
      {showInline && state && text ? (
        <p
          role={state.ok ? "status" : "alert"}
          className={cn(
            "mt-2 text-xs leading-relaxed",
            state.ok ? "text-moss" : "font-medium text-sindoor",
          )}
        >
          {text}
        </p>
      ) : null}
    </form>
  );
}

export function ActionSubmit({
  children,
  pendingText,
  ...props
}: Omit<SubmitButtonProps, "children"> & { children: ReactNode; pendingText?: string }) {
  return (
    <SubmitButton {...props} pendingText={pendingText}>
      {children}
    </SubmitButton>
  );
}
