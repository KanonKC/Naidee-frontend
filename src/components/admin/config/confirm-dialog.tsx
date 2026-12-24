"use client";

import { ReactNode, useState } from "react";
import { AlertDialog, AlertDialogClose, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

/**
 * Asks before `onConfirm`, stays open while it runs, and shows why it failed.
 * Closes itself only once it has worked.
 */
export function ConfirmDialog({
    open,
    onOpenChange,
    title,
    description,
    confirmLabel,
    children,
    onConfirm
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    description: ReactNode;
    confirmLabel: string;
    children?: ReactNode;
    onConfirm: () => Promise<void>;
}) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    function change(next: boolean) {
        if (busy) return;
        setError(null);
        onOpenChange(next);
    }

    async function confirm() {
        setBusy(true);
        setError(null);
        try {
            await onConfirm();
            onOpenChange(false);
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setBusy(false);
        }
    }

    return (
        <AlertDialog open={open} onOpenChange={change}>
            <AlertDialogContent>
                <div className="space-y-1.5">
                    <AlertDialogTitle>{title}</AlertDialogTitle>
                    <AlertDialogDescription render={<div />}>{description}</AlertDialogDescription>
                </div>
                {children}
                {error ? (
                    <p role="alert" className="rounded-md bg-red-50 p-2.5 text-sm break-words text-red-700">
                        {error}
                    </p>
                ) : null}
                <AlertDialogFooter>
                    <AlertDialogClose render={<Button variant="outline" size="lg" disabled={busy} />}>ยกเลิก</AlertDialogClose>
                    <Button size="lg" disabled={busy} onClick={confirm}>
                        {busy ? "กำลังทำ..." : confirmLabel}
                    </Button>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
