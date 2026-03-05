import InvoiceDetailView from "./InvoiceDetailView";

export function generateStaticParams() {
    return [];
}

export default async function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    return <InvoiceDetailView id={id} />;
}
