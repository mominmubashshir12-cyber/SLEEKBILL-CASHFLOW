"use client";

import { useSearchParams } from "next/navigation";
import { useRouter } from "@/hooks/useSafeRouter";;
import dynamic from "next/dynamic";
import { Suspense, useEffect } from "react";
import { Loader2 } from "lucide-react";

const InvoiceDetailView = dynamic(() => import("@/app/(app)/invoices/[id]/InvoiceDetailView"));
const QuoteDetailView = dynamic(() => import("@/app/(app)/quotes/[id]/ClientView"));
const ChallanDetailView = dynamic(() => import("@/app/(app)/delivery-challans/[id]/ClientView"));
const PurchaseBillDetailView = dynamic(() => import("@/app/(app)/purchase-bills/[id]/PurchaseBillDetailView"));
const ItemDetailView = dynamic(() => import("@/app/(app)/items/[id]/ItemDetailView"));
const ClientDetailView = dynamic(() => import("@/app/(app)/clients/[id]/ClientDetailView"));
const PersonDetailClient = dynamic(() => import("@/app/(app)/parties/[id]/PersonDetailClient"));

function ViewContent() {
    const searchParams = useSearchParams();
    const router = useRouter();

    const type = searchParams.get("type");
    const rawId = searchParams.get("id");

    useEffect(() => {
        if (!type || !rawId) {
            router.replace("/dashboard");
        }
    }, [type, rawId, router]);

    if (!type || !rawId) return <div className="p-8 flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-brand-primary" /></div>;

    switch (type) {
        case "invoices": return <InvoiceDetailView id={rawId} />;
        case "quotes": return <QuoteDetailView id={rawId} />;
        case "delivery-challans": return <ChallanDetailView id={rawId} />;
        case "purchase-bills": return <PurchaseBillDetailView id={rawId} />;
        case "items": return <ItemDetailView id={rawId} />;
        case "clients": return <ClientDetailView id={rawId} />;
        case "parties": return <PersonDetailClient id={Number(rawId)} />;
        default: return <div className="p-8 text-center text-text-tertiary">Invalid view type</div>;
    }
}

export default function ViewPage() {
    return (
        <Suspense fallback={<div className="p-8 flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-brand-primary" /></div>}>
            <ViewContent />
        </Suspense>
    );
}
