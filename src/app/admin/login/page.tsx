import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const ERRORS: Record<string, string> = {
    forbidden: "บัญชี Google นี้ไม่ได้อยู่ในรายชื่อ admin",
    google: "เข้าสู่ระบบกับ Google ไม่สำเร็จ ลองใหม่อีกครั้ง",
    state: "หมดเวลาการเข้าสู่ระบบ ลองใหม่อีกครั้ง"
};

export default async function AdminLoginPage({ searchParams }: PageProps<"/admin/login">) {
    const { error } = await searchParams;
    const message = typeof error === "string" ? ERRORS[error] : undefined;

    return (
        <div className="flex min-h-[70vh] items-center justify-center">
            <Card className="w-full max-w-sm">
                <CardHeader>
                    <CardTitle>ไหนดี admin</CardTitle>
                    <CardDescription>เข้าสู่ระบบด้วยบัญชี Google ที่ได้รับอนุญาต</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                    {message ? <p className="rounded-md bg-red-50 p-2 text-sm text-red-700">{message}</p> : null}
                    {/* A plain form: the sign-in is a full-page redirect to Google, not a client navigation. */}
                    <form action="/api/admin/auth/login" method="get">
                        <button
                            type="submit"
                            className="flex h-9 w-full items-center justify-center rounded-lg bg-primary text-sm font-medium text-primary-foreground hover:bg-primary/80"
                        >
                            Sign in with Google
                        </button>
                    </form>
                </CardContent>
            </Card>
        </div>
    );
}
