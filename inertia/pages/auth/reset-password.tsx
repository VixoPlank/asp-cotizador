import { Form, Link } from "@adonisjs/inertia/react";
import { usePage } from "@inertiajs/react";

export default function ResetPassword() {
  const { props } = usePage();
  const token = (props.token as string | undefined) ?? "";
  const email = (props.email as string | undefined) ?? "";

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="space-y-2 text-center">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Reset password</h1>
          <p className="text-sm text-muted-foreground">
            Enter your email and a new password below to reset your account
          </p>
        </div>

        <div className="rounded-lg border border-border bg-card p-6 shadow-sm sm:p-8">
          <Form route="password_resets.update" className="space-y-4">
            {({ errors }) => (
              <>
                <input type="hidden" name="token" value={token} />

                <div className="space-y-2">
                  <label htmlFor="email" className="text-sm font-medium text-foreground">
                    Email
                  </label>
                  <input
                    type="email"
                    name="email"
                    id="email"
                    defaultValue={email}
                    autoComplete="email"
                    required
                    data-invalid={errors.email ? "true" : undefined}
                    className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm text-foreground shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 data-[invalid=true]:border-destructive"
                  />
                  {errors.email ? <p className="text-sm text-destructive">{errors.email}</p> : null}
                </div>

                <div className="space-y-2">
                  <label htmlFor="password" className="text-sm font-medium text-foreground">
                    New password
                  </label>
                  <input
                    type="password"
                    name="password"
                    id="password"
                    autoComplete="new-password"
                    required
                    data-invalid={errors.password ? "true" : undefined}
                    className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm text-foreground shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 data-[invalid=true]:border-destructive"
                  />
                  {errors.password ? (
                    <p className="text-sm text-destructive">{errors.password}</p>
                  ) : null}
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="passwordConfirmation"
                    className="text-sm font-medium text-foreground"
                  >
                    Confirm new password
                  </label>
                  <input
                    type="password"
                    name="passwordConfirmation"
                    id="passwordConfirmation"
                    autoComplete="new-password"
                    required
                    data-invalid={errors.passwordConfirmation ? "true" : undefined}
                    className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm text-foreground shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 data-[invalid=true]:border-destructive"
                  />
                  {errors.passwordConfirmation ? (
                    <p className="text-sm text-destructive">{errors.passwordConfirmation}</p>
                  ) : null}
                </div>

                <button
                  type="submit"
                  className="w-full rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground shadow-xs transition-colors hover:bg-primary/90"
                >
                  Reset password
                </button>
              </>
            )}
          </Form>
        </div>

        <p className="text-center text-sm text-muted-foreground">
          Remembered your password?{" "}
          <Link
            route="session.create"
            className="font-medium text-foreground underline underline-offset-4 hover:text-muted-foreground"
          >
            Login
          </Link>
        </p>
      </div>
    </div>
  );
}
