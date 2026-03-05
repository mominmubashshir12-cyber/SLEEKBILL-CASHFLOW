import ItemDetailView from "./ItemDetailView";

export function generateStaticParams() {
    return [];
}


export default async function ItemDetailPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    return <ItemDetailView id={id} />;
}
