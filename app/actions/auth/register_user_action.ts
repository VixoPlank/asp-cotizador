import User from "#models/user";

type RegisterUserInput = {
  email: string;
  password: string;
  fullName?: string | null;
};

type RegisterUserResult = {
  user: User;
};

export default class RegisterUserAction {
  async execute(input: RegisterUserInput): Promise<RegisterUserResult> {
    const email = input.email.trim().toLowerCase();
    const existing = await User.findBy("email", email);
    if (existing) {
      const err = new Error("Email already taken") as Error & { status?: number };
      err.status = 409;
      throw err;
    }

    /**
     * Do NOT hash here: the AuthFinder mixin on the User model
     * registers a beforeSave hook that hashes the password
     * automatically. Pre-hashing would store a double hash
     * that can never be verified.
     */
    const user = await User.create({
      email,
      fullName: input.fullName?.trim() || null,
      password: input.password,
    });

    return { user };
  }
}
