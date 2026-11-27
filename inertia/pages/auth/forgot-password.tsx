import { Form, Link } from "@adonisjs/inertia/react";

export default function ForgotPassword() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="space-y-2 text-center">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Forgot password</h1>
          <p className="text-sm text-muted-foreground">
            Enter your email below and we will send you a link to reset your password
          </p>
        </div>

        <div className="rounded-lg border border-border bg-card p-6 shadow-sm sm:p-8">
          <Form route="password_resets.store" className="space-y-4">
            {({ errors }) => (
              <>
                <div className="space-y-2">
                  <label htmlFor="email" className="text-sm font-medium text-foreground">
                    Email
                  </label>
                  <input
                    type="email"
                    name="email"
                    id="email"
                    autoComplete="email"
                    required
                    data-invalid={errors.email ? "true" : undefined}
                    className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm text-foreground shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 data-[invalid=true]:border-destructive"
                  />
                  {errors.email ? <p className="text-sm text-destructive">{errors.email}</p> : null}
                </div>

                <button
                  type="submit"
                  className="w-full rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground shadow-xs transition-colors hover:bg-primary/90"
                >
                  Send reset link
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
