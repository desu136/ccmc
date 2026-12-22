/**
 * Centralized UI copy (English MVP baseline).
 * Keeping all labels and messages in one module prepares for future localization.
 */
export const UI_STRINGS = {
  appName: "Cafeteria Balance",
  skipToContent: "Skip to main content",
  auth: {
    signInTitle: "Cafeteria Balance",
    signInSubtitle: "Sign in with your cafeteria owner account.",
    emailLabel: "Email",
    emailPlaceholder: "owner@cafeteria.local",
    passwordLabel: "Password",
    signInButton: "Sign in",
    signingInButton: "Signing in...",
    signOutButton: "Sign out",
    signingOutButton: "Signing out...",
    invalidCredentialsFallback: "Invalid email or password.",
    networkError: "Network error. Check your connection and try again.",
  },
  nav: {
    primaryLabel: "Primary navigation",
    dashboard: "Dashboard",
    students: "Students",
    transactions: "Transactions",
    profile: "My Profile",
    changePassword: "Change Password",
  },
  states: {
    loadingDefault: "Loading...",
    emptyDefaultTitle: "No records found",
    emptyDefaultDescription: "There are no items to display yet.",
    retryButton: "Try again",
  },
  dialog: {
    confirmDefault: "Confirm",
    cancelDefault: "Cancel",
  },
  badges: {
    ACTIVE: "Active",
    INACTIVE: "Inactive",
    CREDIT: "Credit",
    DEBIT: "Debit",
  },
} as const;
