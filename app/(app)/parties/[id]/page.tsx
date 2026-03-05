import PersonDetailClient from "./PersonDetailClient";

export function generateStaticParams() {
    return [];
}

export default async function PersonPage({ params, }: { params: Promise<{ id: string }>; }) {
    const { id } = await params;
    return <PersonDetailClient id={Number(id)} />;
}
