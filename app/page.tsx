import PodVerdictHome from "@/components/podverdict/PodVerdictHome";
import { fetchTrending } from "@/lib/api";

export const revalidate = 60;

export default async function HomePage() {
  const trending = await fetchTrending(6);
  return <PodVerdictHome trending={trending} />;
}
