import { redirect } from "next/navigation";
export default async function Old({ params }: { params: Promise<{ locale: string }> }) {
  redirect(`/${(await params).locale}/fundraisers`);
}
