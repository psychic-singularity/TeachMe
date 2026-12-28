import { LearnWorkspace, type LearnView } from "@/features/session/learn-workspace";

export default async function LearnPage({
  searchParams,
}: {
  searchParams: Promise<{ practice?: string; view?: string }>;
}) {
  const params = await searchParams;
  const initialPractice =
    params.practice === "binary_tree_v1" ? "binary_tree_v1" : undefined;
  const initialView: LearnView =
    params.view === "whiteboard" || params.view === "quiz" || params.view === "chat"
      ? params.view
      : initialPractice
        ? "quiz"
        : "chat";
  return (
    <LearnWorkspace
      initialView={initialView}
      initialPractice={initialPractice}
    />
  );
}
