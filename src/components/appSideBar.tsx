"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Settings,
  FolderGit2,
  GitPullRequest,
  CreditCard,
  ChevronUp,
  User,
  LogOut,
  Sun,
  Moon,
  Laptop,
} from "lucide-react";
import { useTheme } from "next-themes";
import { authClient } from "@/lib/authClient";

import { LogoSymbol } from "@/components/Logo";

import {
  Sidebar,
  useSidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
} from "@/components/ui/sidebar";

import { Blobatar } from "@/components/ui/blobatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export const AppSidebar = () => {
  const { useSession } = authClient;
  const { data: session } = useSession();
  const { setTheme } = useTheme();
  const pathName = usePathname();
  const router = useRouter();
  const { setOpenMobile } = useSidebar();

  const navigationItems = [
    {
      title: "Dashboard",
      url: "/dashboard",
      icon: LayoutDashboard,
    },
    {
      title: "Repositories",
      url: "/dashboard/repository",
      icon: FolderGit2,
    },
    {
      title: "Reviews",
      url: "/dashboard/reviews",
      icon: GitPullRequest,
    },
    {
      title: "Subscription",
      url: "/dashboard/subscription",
      icon: CreditCard,
    },
    {
      title: "Settings",
      url: "/dashboard/settings",
      icon: Settings,
    },
  ];

  const isActive = (url: string) => {
    return (
      pathName === url || (url !== "/dashboard" && pathName.startsWith(url))
    );
  };

  const handleLogout = async () => {
    await authClient.signOut({
      fetchOptions: {
        onSuccess: () => {
          router.push("/login");
        },
      },
    });
  };

  if (!session) {
    return null; // Will implement a skeleton placeholder later if needed
  }

  const user = session.user;
  const userName = user.name || "Guest";
  const userEmail = user.email || "";

  return (
    <Sidebar variant="sidebar" collapsible="icon">
      <SidebarHeader className="h-16 justify-center border-b group-data-[state=expanded]:px-4">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link
                aria-label="PRism dashboard"
                href="/dashboard"
                onClick={() => setOpenMobile(false)}
              >
                <LogoSymbol className="!size-8 text-primary shrink-0" />
                <span className="text-2xl tracking-[-0.05em] text-foreground font-bold">
                  PRism
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup className="pt-5 group-data-[state=expanded]:px-4">
          <SidebarGroupLabel className="mb-2 uppercase tracking-widest text-[11px] font-semibold">
            Workspace
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navigationItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    asChild
                    className="h-11 gap-3 px-3 rounded-xl font-medium data-[active=true]:font-semibold"
                    tooltip={item.title}
                    isActive={isActive(item.url)}
                  >
                    <Link
                      aria-label={item.title}
                      aria-current={isActive(item.url) ? "page" : undefined}
                      href={item.url}
                      onClick={() => setOpenMobile(false)}
                    >
                      <item.icon className="!size-[18px] shrink-0" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t py-4 group-data-[state=expanded]:px-4">
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton
                  size="lg"
                  className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
                >
                  <Blobatar
                    name={user.id}
                    src={user.image || undefined}
                    blobatar={{
                      title: userName,
                      animate: "hover",
                    }}
                    className="h-8 w-8 rounded-lg shrink-0"
                  />
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-semibold">{userName}</span>
                    <span className="truncate text-xs text-sidebar-foreground/70">
                      {userEmail}
                    </span>
                  </div>
                  <ChevronUp className="ml-auto size-4" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                side="top"
                className="min-w-48 w-(--radix-popper-anchor-width)"
              >
                <DropdownMenuLabel>My Account</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link
                    onClick={() => setOpenMobile(false)}
                    href="/dashboard/settings"
                    className="w-full cursor-pointer"
                  >
                    <User className="mr-2 size-4" />
                    <span>Profile</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>
                    <Sun className="mr-2 size-4 dark:hidden" />
                    <Moon className="hidden mr-2 size-4 dark:block" />
                    <span>Theme</span>
                  </DropdownMenuSubTrigger>
                  <DropdownMenuPortal>
                    <DropdownMenuSubContent>
                      <DropdownMenuItem onClick={() => setTheme("light")}>
                        <Sun className="mr-2 size-4" />
                        <span>Light</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setTheme("dark")}>
                        <Moon className="mr-2 size-4" />
                        <span>Dark</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setTheme("system")}>
                        <Laptop className="mr-2 size-4" />
                        <span>System</span>
                      </DropdownMenuItem>
                    </DropdownMenuSubContent>
                  </DropdownMenuPortal>
                </DropdownMenuSub>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={handleLogout}
                  className="text-destructive focus:text-destructive cursor-pointer"
                >
                  <LogOut className="mr-2 size-4" />
                  <span>Log out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
};
