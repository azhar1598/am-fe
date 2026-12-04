"use client";

import { AlertCircle, CheckCircle2, X } from "lucide-react";

type Props = {
  variant: "ok" | "error";
  message: string;
  onDismiss: () => void;
};

export function AdminFlash({ variant, message, onDismiss }: Props) {
  const Icon = variant === "ok" ? CheckCircle2 : AlertCircle;
  return (
    <div
      className={`pv-admin-flash is-${variant}`}
      role={variant === "error" ? "alert" : "status"}
    >
      <Icon size={18} aria-hidden />
      <p>{message}</p>
      <button type="button" aria-label="Dismiss" onClick={onDismiss}>
        <X size={16} />
      </button>
    </div>
  );
}