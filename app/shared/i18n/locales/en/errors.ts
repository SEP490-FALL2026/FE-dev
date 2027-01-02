export const errors = {
  languageLoadError: 'Some labels could not be loaded. Save your work before reloading.',
  reloadPage: 'Reload page',
  forbiddenAction: 'Back to my dashboard',
  backToLogin: 'Back to sign in',
  forbiddenDetails:
    'You are signed in as {{currentRole}}. You do not have permission to access the {{attemptedRole}} dashboard.',
  forbiddenLoginAgain: 'Sign in with another account',
  forbiddenSub: 'You don’t have access to this page',
  forbiddenTitle: 'Error 403',
  genericDetails: 'An unexpected error occurred.',
  genericTitle: 'Error',
  loading: 'Starting SaaS-Sentry…',
  notFoundDetails: 'The requested page could not be found.',
  notFoundTitle: '404'
} as const
