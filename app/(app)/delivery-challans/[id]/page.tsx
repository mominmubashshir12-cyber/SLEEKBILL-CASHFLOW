import ClientView from "./ClientView";

export function generateStaticParams() {
    return [];
}


export default async function Page({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    return <ClientView id={id} />;
}
