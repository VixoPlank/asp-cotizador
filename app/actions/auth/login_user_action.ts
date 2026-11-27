import User from "#models/user";

type LoginUserInput = {
  email: string;
  password: string;
};

type LoginUserResult = {
  user: User;
};

export default class LoginUserAction {
  async execute(input: LoginUserInput): Promise<LoginUserResult> {
    const email = input.email.trim().toLowerCase();
    const user = await User.verifyCredentials(email, input.password);
    return { user };
  }
}
