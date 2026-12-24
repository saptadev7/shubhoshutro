"use client";

import { useFormStatus } from "react-dom";
import { Button, type ButtonProps } from "./button";

/** Submit button for server-action forms that asks for confirmation first. */
export function ConfirmSubmit({
  message,
  onClick,
  disabled,
  ...props
}: ButtonProps & { message: string }) {
  const { pending } = useFormStatus();
  return (
    <Button
      {...props}
      type="submit"
      disabled={pending || disabled}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented) return;
        if (!window.confirm(message)) event.preventDefault();
      }}
    />
  );
}
