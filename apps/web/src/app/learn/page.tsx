import { TeachingClassroom } from "@/features/session/classroom";

export default async function LearnPage({
  searchParams,
}: {
  searchParams: Promise<{ practice?: string }>;
}) {
  const params = await searchParams;
  const initialPractice =
    params.practice === "binary_tree_v1" ? "binary_tree_v1" : undefined;
  return <TeachingClassroom initialPractice={initialPractice} />;
}
