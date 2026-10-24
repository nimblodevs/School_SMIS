import { toast } from "sonner";

export function notifySuccess(message, options) {
  toast.success(message, options);
}

export function notifyError(error, options) {
  const message =
    error instanceof Error ? error.message : String(error || "Something went wrong.");
  toast.error(message, options);
}

export function notifyInfo(message, options) {
  toast.info(message, options);
}
