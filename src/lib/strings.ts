/**
 * Centralized UI copy (English MVP baseline, IMPL-07 / NFR-COMP-04).
 * Keeping all labels and messages in one module prepares for future
 * Afaan Oromo or Amharic localization.
 */
export const UI_STRINGS = {
  appName: "Cafeteria Meal Management",
  skipToContent: "Skip to main content",
  auth: {
    signInTitle: "Cafeteria Meal Management",
    signInSubtitle: "Sign in with your staff or owner account.",
    emailLabel: "Email",
    emailPlaceholder: "staff@cafeteria.local",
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
    mealCheck: "Meal Check",
    students: "Students",
    reports: "Reports",
    staff: "Staff",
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
    DRAFT: "Draft",
    SUSPENDED: "Suspended",
    CANCELLED: "Cancelled",
    EXPIRED: "Expired",
    AVAILABLE: "Available",
    SERVED: "Served",
    UNAVAILABLE: "Unavailable",
    VOIDED: "Voided",
    PENDING: "Pending",
    CONFIRMED: "Confirmed",
    FAILED: "Failed",
    REFUNDED: "Refunded",
  },
  meals: {
    BREAKFAST: "Breakfast",
    LUNCH: "Lunch",
    DINNER: "Dinner",
  },
} as const;
