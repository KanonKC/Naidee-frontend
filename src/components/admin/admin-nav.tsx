"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LogOutIcon } from "lucide-react";
import { adminFetch } from "@/lib/admin/api";
import { REPORTS_CHANGED } from "@/lib/admin/reports";
import { cn } from "@/lib/utils";

const LINKS = [
    { href: "/admin", label: "Dashboard" },
    { href: "/admin/reports", label: "Reports" },
    { href: "/admin/runs", label: "Run history" },
    { href: "/admin/ig-sources", label: "IG Sources" },
    { href: "/admin/ig-token", label: "IG Token" },
    { href: "/admin/venues", label: "Venues" },
    { href: "/admin/food", label: "Food places" },
    { href: "/admin/config", label: "Config" }
];

export function AdminNav() {
    const pathname = usePathname();
    const [email, setEmail] = useState<string | null>(null);
    const [openReports, setOpenReports] = useState(0);

    useEffect(() => {
        if (pathname === "/admin/login") return;
        fetch("/api/admin/auth/me", { cache: "no-store" })
            .then((res) => (res.ok ? res.json() : null))
            .then((body) => setEmail(body?.email ?? null))
            .catch(() => setEmail(null));
    }, [pathname]);

    useEffect(() => {
        if (pathname === "/admin/login") return;
        const load = () => {
            adminFetch<{ open: number }>("event-reports/summary")
                .then((body) => setOpenReports(body.open))
                .catch(() => setOpenReports(0));
        };
        load();
        window.addEventListener(REPORTS_CHANGED, load);
        return () => window.removeEventListener(REPORTS_CHANGED, load);
    }, [pathname]);

    if (pathname === "/admin/login") return null;

    return (
        <header className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur">
            <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
                <Link href="/admin" className="font-semibold text-primary">
                    ไหนดี admin
                </Link>
                <nav className="flex gap-1 overflow-x-auto">
                    {LINKS.map((link) => {
                        const active = link.href === "/admin" ? pathname === "/admin" : pathname.startsWith(link.href);
                        return (
                            <Link
                                key={link.href}
                                href={link.href}
                                className={cn("rounded-md px-2.5 py-1 text-sm whitespace-nowrap", active ? "bg-muted font-medium" : "text-muted-foreground hover:text-foreground")}
                            >
                                {link.label}
                                {link.href === "/admin/reports" && openReports > 0 ? (
                                    <span className="ml-1.5 rounded-full bg-primary px-1.5 py-0.5 text-xs font-medium text-primary-foreground tabular-nums">{openReports}</span>
                                ) : null}
                            </Link>
                        );
                    })}
                </nav>
                <div className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="hidden sm:inline">{email}</span>
                    <button
                        type="button"
                        title="Sign out"
                        className="rounded-md p-1.5 hover:bg-muted"
                        onClick={async () => {
                            await fetch("/api/admin/auth/logout", { method: "POST" });
                            window.location.assign(new URL("/admin/login", window.location.origin));
                        }}
                    >
                        <LogOutIcon className="size-4" />
                    </button>
                </div>
            </div>
        </header>
    );
}
