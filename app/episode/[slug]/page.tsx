import type { Metadata } from "next";
import { notFound } from "next/navigation";

import EpisodeScorecard from "@/components/podverdict/EpisodeScorecard";
import { fetchEpisodeBySlug } from "@/lib/api";

type EpisodePageProps = {
  params: Promise<{ slug: string }>;
};

export const revalidate = 300;

export async function generateMetadata({
  params,
}: EpisodePageProps): Promise<Metadata> {
  const { slug } = await params;
  const episode = await fetchEpisodeBySlug(slug);
  if (!episode) return { title: "Episode not found" };
  const description = episode.analysis.editorialVerdict.slice(0, 300);
  return {
    title: episode.analysis.seoHeadline,
    description,
    alternates: { canonical: `/episode/${episode.slug}` },
    openGraph: {
      type: "article",
      title: episode.analysis.seoHeadline,
      description,
      images: [
        {
          url: episode.thumbnailUrl,
          width: 1280,
          height: 720,
          alt: episode.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: episode.analysis.seoHeadline,
      description,
      images: [episode.thumbnailUrl],
    },
  };
}

export default async function EpisodePage({ params }: EpisodePageProps) {
  const { slug } = await params;
  const episode = await fetchEpisodeBySlug(slug);
  if (!episode) notFound();

  return <EpisodeScorecard episode={episode} />;
}
