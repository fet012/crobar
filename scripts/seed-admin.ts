// npm run seed:admin            — create the first staff account from ADMIN_SEED_EMAIL / ADMIN_SEED_PASSWORD
// npm run seed:admin -- --reset — also set that password if the account already exists
import "./_env";
import mongoose from "mongoose";
import { dbConnect } from "@/lib/db";
import { hashPassword, newStaffSchema } from "@/lib/staff";
import { StaffUser } from "@/models/StaffUser";

(async () => {
  const p = newStaffSchema.safeParse({ name: "Owner", email: process.env.ADMIN_SEED_EMAIL ?? "", password: process.env.ADMIN_SEED_PASSWORD ?? "" });
  if (!p.success) throw new Error("Set ADMIN_SEED_EMAIL and ADMIN_SEED_PASSWORD (at least 10 characters) in .env.local.");
  if ((process.env.SESSION_SECRET ?? "").length < 32) console.warn("Warning: signing in won't work until SESSION_SECRET (32+ characters) is set.");
  await dbConnect();
  await StaffUser.createIndexes();
  const { name, email } = p.data;
  const passwordHash = await hashPassword(p.data.password);
  if (!(await StaffUser.exists({ email }))) {
    await StaffUser.create({ name, email, passwordHash });
    console.log("Staff account created. Sign in at /admin.");
  } else if (process.argv.includes("--reset")) {
    await StaffUser.updateOne({ email }, { $set: { passwordHash, active: true }, $inc: { sessionVersion: 1 } });
    console.log("Password reset. Sign in at /admin.");
  } else {
    console.log("That account already exists. Add -- --reset to set its password again.");
  }
  await mongoose.disconnect();
})().catch(async (e) => {
  console.error(e instanceof Error ? e.message : e);
  await mongoose.disconnect().catch(() => undefined);
  process.exit(1);
});
