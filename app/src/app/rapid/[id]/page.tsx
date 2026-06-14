import { notFound } from "next/navigation";
import { getUnit } from "@/lib/lessons";
import { RapidReview } from "@/components/rapid-review";

export default async function RapidPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!getUnit(id)) notFound();
  return <RapidReview unitId={id} />;
}
