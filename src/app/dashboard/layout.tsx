export const instant = false;

import "./workspace.css";
import { LoginThemeToggle } from "@/components/LoginThemeToggle";
import { env } from "@/env";
import { QueryProvider } from "@/components/providers/query-provider";
import React from "react";
import {
  SidebarProvider,
  SidebarTrigger,
  SidebarInset,
} from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/appSideBar";
import { Separator } from "@/components/ui/separator";
import { requireAuth } from "@/modules/auth/utils/authUtils";
import { DashboardBreadcrumb } from "@/components/DashboardBreadcrumb";

const DashboardLayout = async ({ children }: { children: React.ReactNode }) => {
  const session = await requireAuth();
  return (
    <QueryProvider key={session.user.id}>
      <SidebarProvider>
        <AppSidebar />
        <SidebarInset className="min-w-0 workspace">
          <header className="flex h-16 shrink-0 items-center gap-3 border-b bg-card px-4 lg:px-8">
            <SidebarTrigger className="-ml-1" />
            <Separator orientation="vertical" className="!h-5 !self-center" />
            <DashboardBreadcrumb />
            <div className="ml-auto">
              <LoginThemeToggle />
            </div>
          </header>
          <main
            id="main-content"
            className="flex min-w-0 flex-1 flex-col gap-5 p-4 py-6 lg:p-8 xl:p-10"
          >
            {env.REVIEW_DISABLED && (
              <p role="status">Reviews are disabled in this demo.</p>
            )}
            {children}
          </main>
        </SidebarInset>
      </SidebarProvider>
    </QueryProvider>
  );
};

export default DashboardLayout;
