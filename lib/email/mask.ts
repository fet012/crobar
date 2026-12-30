/** "a***@gmail.com" */
export const maskEmail = (email: string) => email.replace(/^(.)[^@]*/, "$1***");

/** Provider messages can repeat the guest's address. */
export const withoutAddresses = (s: string) => s.replace(/[^\s<>"']+@[^\s<>"']+/g, "[address]");
