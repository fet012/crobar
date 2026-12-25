import { redirect } from "next/navigation";
import { AdminApp } from "@/components/admin/AdminApp";
import { currentStaff } from "@/lib/admin/session";
import { loadJoinPage } from "@/lib/joinPage";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const staff = await currentStaff();
  if (!staff) redirect("/admin/login");
  const { teams } = await loadJoinPage();
  return <AdminApp staffName={staff.name || staff.email} teams={teams} />;
}
