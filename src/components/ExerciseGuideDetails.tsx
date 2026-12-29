import { EXERCISE_GUIDE } from '../data/fitness';

export function ExerciseGuideDetails({ name }: { name: string }) {
  const raw = EXERCISE_GUIDE[name];
  if (!raw) return null;
  const [setup, act, avoid] = raw.split('|');

  return (
    <details className="my-1 text-body-sm">
      <summary className="cursor-pointer text-light-primary select-none">Cách tập</summary>
      <ol className="list-decimal pl-5 mt-1 flex flex-col gap-0.5 text-light-on-surface">
        <li>{setup}.</li>
        <li>{act}.</li>
      </ol>
      <p className="mt-1 text-light-on-surface">
        <strong>Tránh:</strong> {avoid}.
      </p>
      <a
        href={`https://www.youtube.com/results?search_query=${encodeURIComponent(
          'cách tập ' + name + ' đúng kỹ thuật',
        )}`}
        target="_blank"
        rel="noopener noreferrer"
        className="underline text-light-primary inline-block mt-1"
      >
        Tìm video mẫu trên YouTube
      </a>
    </details>
  );
}
