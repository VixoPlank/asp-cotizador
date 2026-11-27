import { Form, Link } from "@adonisjs/inertia/react";
import { usePage } from "@inertiajs/react";

export default function Login() {
  const { props } = usePage();
  const returnTo = (props.returnTo as string | undefined) ?? "";

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="space-y-2 text-center">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Login</h1>
          <p className="text-sm text-muted-foreground">
            Enter your details below to login to your account
          </p>
        </div>

        <div className="rounded-lg border border-border bg-card p-6 shadow-sm sm:p-8">
          <Form route="session.store" className="space-y-4">
            {({ errors }) => (
              <>
                {returnTo ? <input type="hidden" name="returnTo" value={returnTo} /> : null}

                <div className="space-y-2">
                  <label htmlFor="email" className="text-sm font-medium text-foreground">
                    Email
                  </label>
                  <input
                    type="email"
                    name="email"
                    id="email"
                    autoComplete="username"
                    required
                    data-invalid={errors.email ? "true" : undefined}
                    className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm text-foreground shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 data-[invalid=true]:border-destructive"
                  />
                  {errors.email ? <p className="text-sm text-destructive">{errors.email}</p> : null}
                </div>

                <div className="space-y-2">
                  <label htmlFor="password" className="text-sm font-medium text-foreground">
                    Password
                  </label>
                  <input
                    type="password"
                    name="password"
                    id="password"
                    autoComplete="current-password"
                    required
                    data-invalid={errors.password ? "true" : undefined}
                    className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm text-foreground shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 data-[invalid=true]:border-destructive"
                  />
                  {errors.password ? (
                    <p className="text-sm text-destructive">{errors.password}</p>
                  ) : null}
                </div>

                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 text-sm text-foreground">
                    <input
                      type="checkbox"
                      name="remember"
                      value="true"
                      className="size-4 rounded-sm border border-input bg-transparent accent-primary"
                    />
                    Remember me
                  </label>
                  <Link
                    route="password_resets.create"
                    className="text-sm font-medium text-foreground underline underline-offset-4 hover:text-muted-foreground"
                  >
                    Forgot password?
                  </Link>
                </div>

                <button
                  type="submit"
                  className="w-full rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground shadow-xs transition-colors hover:bg-primary/90"
                >
                  Login
                </button>
              </>
            )}
          </Form>
        </div>

        <p className="text-center text-sm text-muted-foreground">
          Don't have an account?{" "}
          <Link
            route="new_account.create"
            className="font-medium text-foreground underline underline-offset-4 hover:text-muted-foreground"
          >
            Sign up
          </Link>
        </p>
      </div>
    </div>
  );
}
