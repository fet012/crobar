import { venueConfig } from "../venue.config";

/** Why marketing emails can't go out yet, in words for staff, or null when all is set. */
export function marketingBlocked(): string | null {
  if (!venueConfig.legalEntity || !venueConfig.postalAddress) return "Crobar’s registered business name and postal address are needed first. Every email like this must show them.";
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) return "Resend, the email service, isn’t set up yet.";
  return null;
}
