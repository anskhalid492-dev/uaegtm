// Messages for the error codes Better Auth and our launch gate put on the redirect (log in and sign up).
const LINK = "That sign-in link has expired or was already used. Enter your email to get a new one.";
const NOT_LINKED =
  "An account with this email already exists, and Google hasn't confirmed this address is verified, so we didn't connect them. Sign in with an email link instead.";

export function errorMessage(code: string): string {
  switch (code.toLowerCase()) {
    case "invalid_token":
    case "expired_token":
    case "attempts_exceeded":
      return LINK;
    case "account_not_linked":
    case "unable_to_link_account":
    case "email_doesn't_match":
    case "email_does_not_match":
      return NOT_LINKED;
    case "email_not_verified":
      return "Google hasn't verified this email address, so we can't use it to sign in. Use an email link instead.";
    case "access_denied":
      return "This account can't sign in right now. If you were invited, use the address the invitation was sent to.";
    case "method_off":
      return "That sign-in method isn't available right now. Try another one.";
    case "closed":
      return "Customer sign-in isn't open yet.";
    case "maintenance":
      return "UAEGTM is down for maintenance. Please try again shortly.";
    default:
      return "Sign-in didn't finish. Please try again.";
  }
}
