import { router, usePage } from "@inertiajs/react";
import { useEffect } from "react";
import { toast } from "sonner";
import type { Data } from "@generated/data";

/**
 * Toast action configuration
 */
type ToastAction = {
  label: string;
  url: string;
  method?: "get" | "post" | "put" | "patch" | "delete";
};

/**
 * Hook that shows flash messages as toasts using the Inertia flash system.
 * The backend sets them via `session.flash(...)` or the `ctx.toast()` helper
 * (see `app/extensions/http_context.ts`), and the Inertia middleware shares
 * them with every page render.
 *
 * The effect never runs during SSR, so it is safe to trigger toasts here.
 */
export function useFlashToast() {
  const { props } = usePage<Data.SharedProps>();
  const flash = props.flash;

  useEffect(() => {
    if (!flash) {
      return;
    }

    const action = flash.toastAction as ToastAction | undefined;
    const actionOptions = action
      ? {
          action: {
            label: action.label,
            onClick: () => {
              if (action.method && action.method !== "get") {
                router[action.method](action.url);
              } else {
                router.visit(action.url);
              }
            },
          },
        }
      : undefined;

    if (flash.success) {
      toast.success(flash.success, actionOptions);
    }

    if (flash.error) {
      toast.error(flash.error, actionOptions);
    }

    if (flash.warning) {
      toast.warning(flash.warning, actionOptions);
    }

    if (flash.info) {
      toast.info(flash.info, actionOptions);
    }
  }, [flash]);
}
