const paths = {
  book: "M12 9Q8 6 2 6v12q6 0 10 3 4-3 10-3V6q-6 0-10 3v12M12 2v3M6 2l2 2m10-2-2 2",
  chat: "M6 18H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3h14a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-7l-6 4zM7 9h10M7 13h6",
  whiteboard: "M8 2h8v6H8zM2 16h7v6H2zM15 16h7v6h-7zM12 8v4M5.5 16v-4h13v4",
  quiz: "M9 5H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-4M9 2h6v5H9zM8 14l3 3 5-6",
};

export function ClassroomIcon({ name, size = 18 }: {
  name: keyof typeof paths;
  size?: number;
}) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}
