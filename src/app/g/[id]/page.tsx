import type { Metadata } from "next";
import { Table } from "@/components/table";
import { SITE } from "@/lib/site";

type Props = { params: Promise<{ id: string }> };

const clean = (id: string) => id.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = clean((await params).id);
  const title = `Join game ${id}`;
  return { title, robots: { index: false }, openGraph: { title: `${title} on ${SITE}` } };
}

export default async function Page({ params }: Props) {
  const id = clean((await params).id) || "none";
  return <Table key={id} id={id} />;
}
