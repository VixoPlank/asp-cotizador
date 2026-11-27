import { HttpContext } from "@adonisjs/core/http";
import { BaseSerializer } from "@adonisjs/core/transformers";
import { type SimplePaginatorMetaKeys } from "@adonisjs/lucid/types/querybuilder";

/**
 * Toast action configuration
 */
export type ToastAction = {
  label: string;
  url: string;
  method?: "get" | "post" | "put" | "patch" | "delete";
};

declare module "@adonisjs/core/http" {
  interface HttpContext {
    /**
     * Show a toast message with status and message string
     * @param status - The status type (success, error, warning, info)
     * @param message - The message string to display
     * @param options - Optional configuration for the toast
     * @param options.action - Toast button configuration (label, url, method)
     * @returns void
     */
    toast(
      status: "success" | "error" | "warning" | "info",
      message: string,
      options?: {
        action?: ToastAction;
      },
    ): void;

    /**
     * Serialize transformer data using BaseSerializer
     */
    serialize: ApiSerializer["serialize"];
  }
}

/**
 * Custom serializer for API responses. No wrapping - returns data directly.
 * Handles pagination metadata for Lucid ORM query results.
 */
class ApiSerializer extends BaseSerializer<{
  Wrap?: undefined;
  PaginationMetaData: SimplePaginatorMetaKeys;
}> {
  wrap: undefined = undefined;

  definePaginationMetaData(metaData: unknown): SimplePaginatorMetaKeys {
    if (!this.isLucidPaginatorMetaData(metaData)) {
      throw new Error(
        "Invalid pagination metadata. Expected metadata to contain Lucid pagination keys",
      );
    }
    return metaData as SimplePaginatorMetaKeys;
  }
}

const serializer = new ApiSerializer();

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- matches serializer.serialize overloads
HttpContext.instanceProperty("serialize", function (this: HttpContext, values: any): any {
  return serializer.serialize(values, this.containerResolver);
});

/**
 * Extend HttpContext with toast helper using Inertia flash (instanceProperty
 * so it can be destructured). The frontend consumes the flash data in the
 * useFlashToast hook, which renders it with sonner.
 */
HttpContext.instanceProperty(
  "toast",
  function (
    this: HttpContext,
    status: "success" | "error" | "warning" | "info",
    message: string,
    options?: { action?: ToastAction },
  ) {
    if (!this || !this.inertia || !this.session) {
      throw new Error(
        "Toast helper called without proper HttpContext. Ensure the session and Inertia middlewares are registered and the method is called within a controller action.",
      );
    }

    this.session.flash(status, message);
    if (options?.action) {
      this.session.flash("toastAction", options.action);
    }
  },
);
