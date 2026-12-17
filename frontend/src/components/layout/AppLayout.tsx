import { ReactNode } from "react";
import { TopNav } from "./TopNav";
import { LeftSidebar } from "./LeftSidebar";
import { RightSidebar, RightVariant } from "./RightSidebar";
import { useApp } from "@/store/AppStore";

type Props = { children: ReactNode; left?: boolean; right?: boolean; rightVariant?: RightVariant };

export const AppLayout = ({ children, left = true, right = true, rightVariant = "feed" }: Props) => {
  const { systemSettings } = useApp();
  const maintenanceMode = systemSettings.maintenanceMode === true;
  const maintenanceMessage = typeof systemSettings.maintenanceMessage === "string"
    ? systemSettings.maintenanceMessage
    : "The platform is in scheduled maintenance. Some features may be temporarily unavailable.";

  return (
    <div className="min-h-screen bg-background">
      <TopNav />
      {maintenanceMode && (
        <div
          role="status"
          className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-center text-sm text-amber-900 dark:text-amber-200"
        >
          {maintenanceMessage}
        </div>
      )}
      <div className="mx-auto flex max-w-7xl gap-6 px-4 py-6">
        {left && <LeftSidebar />}
        <main className="app-content min-w-0 flex-1 animate-fade-in">{children}</main>
        {right && <RightSidebar variant={rightVariant} />}
      </div>
    </div>
  );
};
