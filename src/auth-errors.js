export function authErrorMessage(error) {
  const messages = {
    'auth/invalid-credential': 'The email or password is incorrect.',
    'auth/invalid-email': 'Enter a valid email address.',
    'auth/email-already-in-use': 'An account already exists for that email. Sign in instead.',
    'auth/weak-password': 'Use a password with at least six characters.',
    'auth/too-many-requests': 'Too many sign-in attempts. Please wait and try again.',
    'auth/network-request-failed': 'Authentication could not be reached. Check your internet connection.',
    'auth/operation-not-allowed': 'This sign-in provider is not enabled. Ask the project owner to configure it in Firebase.',
    'auth/popup-blocked': 'Your browser blocked the sign-in window. Allow popups for this site and try again.',
    'auth/popup-closed-by-user': 'Sign-in was canceled. No account changes were made.',
    'auth/cancelled-popup-request': 'Another sign-in window is already open. Finish it or try again.',
    'auth/account-exists-with-different-credential': 'This email already uses a different sign-in method. Sign in using your original method. Accounts are not automatically linked.',
    'auth/invalid-oauth-client-id': 'The provider registration is incomplete. Ask the project owner to check its OAuth client settings.',
    'auth/invalid-oauth-provider': 'This sign-in provider is not configured correctly in Firebase.',
    'auth/unauthorized-domain': 'This domain is not authorized in Firebase Authentication.',
    'auth/invalid-api-key': 'The Firebase web configuration is invalid. Ask the project owner to check it.',
    'auth/user-disabled': 'This account has been disabled.',
  };
  return messages[error.code] ?? 'Authentication failed. Please try again or check the Firebase setup.';
}
