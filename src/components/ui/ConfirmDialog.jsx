import { Button } from "./Button";
import { Modal } from "./Modal";

export function ConfirmDialog({
  title,
  description,
  confirmLabel = "Təsdiqlə",
  cancelLabel = "Ləğv et",
  danger = true,
  busy = false,
  error = "",
  onConfirm,
  onClose,
}) {
  return (
    <Modal description={description} onClose={onClose} title={title}>
      <div className="space-y-4 p-6">
        {error && (
          <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-3">
          <Button disabled={busy} onClick={onClose} variant="secondary">
            {cancelLabel}
          </Button>
          <Button
            disabled={busy}
            onClick={onConfirm}
            variant={danger ? "danger" : "primary"}
          >
            {busy ? "…" : confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
