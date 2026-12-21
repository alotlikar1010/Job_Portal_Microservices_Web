"use client";

import Link from "next/link";
import { Briefcase, ChevronDown, Home, Info, LogOut, Menu, User } from "lucide-react";
import { useAppData } from "@/context/AppContext";
import { authPath, roles, type Role } from "./auth-roles";
import { ModeToggle } from "./mode-toggle";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { Button } from "./ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "./ui/dropdown-menu";

const links = [
  { href: "/", label: "Home", icon: Home },
  { href: "/jobs", label: "Jobs", icon: Briefcase },
  { href: "/about", label: "About", icon: Info },
];

function LoginDropdown() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button className="h-10 rounded-xl bg-blue-600 px-3 text-white hover:bg-blue-700 sm:px-5">
          Login <ChevronDown aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={10} className="w-60 p-1.5 font-[system-ui]">
        {(Object.keys(roles) as Role[]).map(role => {
          const { icon: Icon, label } = roles[role];
          return (
            <DropdownMenuItem key={role} asChild className="min-h-11 gap-3">
              <Link href={authPath("login", role)}>
                <Icon aria-hidden className="text-blue-500" /> Login as {label}
              </Link>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default function NavBar() {
  const { isAuth, user, logoutUser } = useAppData();

  return (
    <nav aria-label="Main" className="sticky top-0 z-50 border-b bg-background/95 font-[system-ui] backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-3 sm:px-6">
        <Link href="/" className="text-lg font-extrabold tracking-tight sm:text-2xl">
          <span className="text-blue-600 dark:text-blue-400">Hire</span>
          <span className="text-red-600 dark:text-red-400">Heaven</span>
        </Link>
        <div className="hidden gap-2 md:flex">
          {links.map(({ href, icon: Icon, label }) => (
            <Button key={href} asChild variant="ghost">
              <Link href={href}><Icon aria-hidden />{label}</Link>
            </Button>
          ))}
        </div>
        <div className="flex items-center gap-1 sm:gap-3">
          {isAuth ? (
            <DropdownMenu>
              <DropdownMenuTrigger aria-label="Account menu" className="rounded-full">
                <Avatar>
                  <AvatarImage src={user?.profile_pic || undefined} alt="" />
                  <AvatarFallback>{user?.name?.[0] || "U"}</AvatarFallback>
                </Avatar>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <div className="border-b p-2 text-sm">
                  <p className="truncate font-semibold">{user?.name}</p>
                  <p className="truncate text-muted-foreground">{user?.email}</p>
                </div>
                <DropdownMenuItem asChild>
                  <Link href="/account"><User aria-hidden />My Profile</Link>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => logoutUser()}>
                  <LogOut aria-hidden />Logout
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : <LoginDropdown />}
          <ModeToggle />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="md:hidden" aria-label="Navigation menu">
                <Menu aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              {links.map(({ href, icon: Icon, label }) => (
                <DropdownMenuItem key={href} asChild className="min-h-11">
                  <Link href={href}><Icon aria-hidden />{label}</Link>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </nav>
  );
}
