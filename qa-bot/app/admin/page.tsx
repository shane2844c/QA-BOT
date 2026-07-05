import { AppHeader } from "@/app/components/app-header";
import { AdminClient } from "./admin-client";

export default function AdminPage() {
  return (
    <div className="app-frame">
      <AppHeader active="admin" />
      <AdminClient />
    </div>
  );
}

