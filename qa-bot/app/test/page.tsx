import { AppHeader } from "@/app/components/app-header";
import { TestBot } from "./test-bot";

export default function TestPage() {
  return (
    <div className="app-frame test-frame">
      <AppHeader active="test" />
      <TestBot />
    </div>
  );
}

