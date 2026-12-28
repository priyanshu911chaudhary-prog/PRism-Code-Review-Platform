"use client";
import { SlidersHorizontal as HeaderIcon } from "lucide-react";

import { ProfilePage } from "@/modules/settings/components/ProfileForm";
import { RepositoryList } from "@/modules/settings/components/RepositoryList";
import { PageHeader } from "@/components/PageHeader";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const SettingPage = () => {
  return (
    <div className="flex flex-col gap-6 w-full max-w-5xl mx-auto">
      <PageHeader
        icon={<HeaderIcon />}
        title="Settings"
        description="Manage your account settings and connected services"
      />

      <Tabs defaultValue="profile" className="w-full">
        <TabsList className="mb-4 h-11 border bg-card p-1 rounded-xl">
          <TabsTrigger
            className="px-4 rounded-lg data-active:bg-secondary data-active:text-secondary-foreground"
            value="profile"
          >
            Profile
          </TabsTrigger>
          <TabsTrigger
            className="px-4 rounded-lg data-active:bg-secondary data-active:text-secondary-foreground"
            value="repositories"
          >
            Repositories
          </TabsTrigger>
        </TabsList>
        <TabsContent value="profile" className="mt-0 outline-none">
          <ProfilePage />
        </TabsContent>
        <TabsContent value="repositories" className="mt-0 outline-none">
          <RepositoryList />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default SettingPage;
