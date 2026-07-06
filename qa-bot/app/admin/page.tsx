import { AppHeader } from "@/app/components/app-header";
import { AdminGate } from "./admin-gate";

export default function AdminPage() {
  return (
    <div className="app-frame">
      <AppHeader active="admin" />
      <AdminGate />
    </div>
  );
}

