import PurchaseBillDetailView from "./PurchaseBillDetailView";

export function generateStaticParams() {
    return [];
}


export default async function PurchaseBillDetailPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    return <PurchaseBillDetailView id={id} />;
}
