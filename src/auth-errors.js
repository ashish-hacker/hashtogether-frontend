export function authErrorMessage(error) {
  const messages = {
    'auth/invalid-credential': 'The email or password is incorrect.',
    'auth/invalid-email': 'Enter a valid email address.',
    'auth/email-already-in-use': 'An account already exists for that email. Sign in instead.',
    'auth/weak-password': 'Use a password with at least six characters.',
    'auth/too-many-requests': 'Too many sign-in attempts. Please wait and try again.',
    'auth/network-request-failed': 'Authentication could not be reached. Check your internet connection.',
    'auth/operation-not-allowed': 'Email/password sign-in is not enabled. Ask the project owner to enable it in Firebase.',
    'auth/unauthorized-domain': 'This domain is not authorized in Firebase Authentication.',
    'auth/invalid-api-key': 'The Firebase web configuration is invalid. Ask the project owner to check it.',
    'auth/user-disabled': 'This account has been disabled.',
  };
  return messages[error.code] ?? 'Authentication failed. Please try again or check the Firebase setup.';
}
