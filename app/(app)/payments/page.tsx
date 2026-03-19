"use client";

import { useEffect } from "react";
import { useRouter } from "@/hooks/useSafeRouter";
import { ArrowLeftRight } from "lucide-react";

export default function PaymentsRedirectPage() {
    const router = useRouter();

    useEffect(() => {
        router.replace("/transactions");
    }, [router]);

    return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] text-center space-y-4">
            <div className="w-16 h-16 bg-gradient-to-br from-violet-500/20 to-violet-500/20 rounded-full flex items-center justify-center animate-pulse">
                <ArrowLeftRight className="w-8 h-8 text-violet-500" />
            </div>
            <h1 className="text-2xl font-black text-text-primary tracking-tight">Redirecting to Money Flow...</h1>
            <p className="text-sm text-text-secondary max-w-md">
                The payments ledger has been unified with the transactions feed into a single Money Flow experience.
            </p>
        </div>
    );
}
