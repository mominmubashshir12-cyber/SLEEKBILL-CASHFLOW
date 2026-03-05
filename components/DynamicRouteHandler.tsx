"use client";

import { usePathname } from "next/navigation";
import dynamic from "next/dynamic";

const InvoiceDetailView = dynamic(() => import("@/app/(app)/invoices/[id]/InvoiceDetailView"));
const QuoteDetailView = dynamic(() => import("@/app/(app)/quotes/[id]/ClientView"));
const ChallanDetailView = dynamic(() => import("@/app/(app)/delivery-challans/[id]/ClientView"));
const PurchaseBillDetailView = dynamic(() => import("@/app/(app)/purchase-bills/[id]/PurchaseBillDetailView"));
const ItemDetailView = dynamic(() => import("@/app/(app)/items/[id]/ItemDetailView"));
const ClientDetailView = dynamic(() => import("@/app/(app)/clients/[id]/ClientDetailView"));
const PersonDetailClient = dynamic(() => import("@/app/(app)/parties/[id]/PersonDetailClient"));

const DYNAMIC_ROUTES = [
    { pattern: /^\/invoices\/([^/]+)$/, Component: InvoiceDetailView, idType: "string" as const },
    { pattern: /^\/quotes\/([^/]+)$/, Component: QuoteDetailView, idType: "string" as const },
    { pattern: /^\/delivery-challans\/([^/]+)$/, Component: ChallanDetailView, idType: "string" as const },
    { pattern: /^\/purchase-bills\/([^/]+)$/, Component: PurchaseBillDetailView, idType: "string" as const },
    { pattern: /^\/items\/([^/]+)$/, Component: ItemDetailView, idType: "string" as const },
    { pattern: /^\/clients\/([^/]+)$/, Component: ClientDetailView, idType: "string" as const },
    { pattern: /^\/parties\/([^/]+)$/, Component: PersonDetailClient, idType: "number" as const },
];

const SKIP_IDS = new Set(["new", "edit", "create"]);

export default function DynamicRouteHandler({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();

    for (const { pattern, Component, idType } of DYNAMIC_ROUTES) {
        const match = pathname.match(pattern);
        if (match && match[1] && !SKIP_IDS.has(match[1])) {
            const rawId = match[1];
            if (idType === "number") {
                const numId = Number(rawId);
                if (!isNaN(numId)) {
                    return <Component id={numId as any} />;
                }
            } else {
                return <Component id={rawId as any} />;
            }
        }
    }

    return <>{children}</>;
}
