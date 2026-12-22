import { ProjectView } from "@/components/project/ProjectView";

export const metadata = { title: "Project · BriefReady" };

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ProjectView id={id} />;
}
