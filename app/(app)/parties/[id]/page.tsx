import PersonDetailClient from "./PersonDetailClient";

export default async function PersonPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    return <PersonDetailClient id={Number(id)} />;
}

export async function generateStaticParams() {
    return [{ id: "1" }];
}
