"use client";

import { useEffect, useState } from "react";

type Props = {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  variant?: "danger" | "default";
  requirePhrase?: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export function AdminConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  variant = "default",
  requirePhrase,
  busy = false,
  onConfirm,
  onCancel,
}: Readonly<Props>) {
  const [typed, setTyped] = useState("");

  useEffect(() => {
    if (!open) setTyped("");
  }, [open]);

  if (!open) return null;

  const phraseOk =
    !requirePhrase || typed.trim() === requirePhrase.trim();

  return (
    <div className="pv-admin-dialog-backdrop" role="presentation" onClick={onCancel}>
      <div
        className={`pv-admin-dialog${variant === "danger" ? " is-danger" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="pv-admin-dialog-title"
        onClick={(event) => event.stopPropagation()}
      >
        <h3 id="pv-admin-dialog-title">{title}</h3>
        <p className="pv-admin-dialog-desc">{description}</p>
        {requirePhrase && (
          <label className="pv-admin-dialog-field">
            Type <code>{requirePhrase}</code> to confirm
            <input
              type="text"
              value={typed}
              autoComplete="off"
              spellCheck={false}
              disabled={busy}
              onChange={(e) => setTyped(e.target.value)}
            />
          </label>
        )}
        <div className="pv-admin-dialog-actions">
          <button type="button" disabled={busy} onClick={onCancel}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={
              variant === "danger" ? "pv-admin-dialog-danger" : undefined
            }
            disabled={busy || !phraseOk}
            onClick={onConfirm}
          >
            {busy ? "Working…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}