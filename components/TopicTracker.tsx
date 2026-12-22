import { CHECKPOINTS, CHECKPOINT_LABELS, type Checkpoint } from "@/lib/schemas";

/** Short names that fit under a circle. The full name is used everywhere else. */
const SHORT: Record<Checkpoint, string> = {
  interests: "Interests",
  strengths: "Strengths",
  dislikes: "Dislikes",
  environment: "Workday",
  values: "Values",
  financial: "Money",
  sustainability: "Energy",
  life_vision: "Future",
};

/** Each topic gets a pastel along the aura spectrum: pink → lavender → sky → mint → cream. */
export const TOPIC_COLORS: Record<Checkpoint, [string, string]> = {
  interests: ["#f7c6d9", "#f9d3e2"],
  strengths: ["#f7c6d9", "#cfc2f7"],
  dislikes: ["#cfc2f7", "#dcd3fa"],
  environment: ["#cfc2f7", "#a8d5f5"],
  values: ["#a8d5f5", "#bfe0f8"],
  financial: ["#a8d5f5", "#b4e4cc"],
  sustainability: ["#b4e4cc", "#c6ecd9"],
  life_vision: ["#b4e4cc", "#fff3d6"],
};

type Props = { covered: Checkpoint[]; current: Checkpoint | null };

export function TopicTracker({ covered, current }: Props) {
  return (
    <ol className="topic-tracker" aria-label={`Topics: ${covered.length} of ${CHECKPOINTS.length} explored`}>
      {CHECKPOINTS.map((c) => {
        const done = covered.includes(c);
        const active = !done && c === current;
        const [a, b] = TOPIC_COLORS[c];
        const state = done ? "done" : active ? "active" : "todo";
        return (
          <li
            key={c}
            className="topic"
            data-state={state}
            style={{ "--c1": a, "--c2": b } as React.CSSProperties}
            title={CHECKPOINT_LABELS[c]}
          >
            <span className="topic-dot" aria-hidden="true" />
            <span className="topic-label" aria-hidden="true">
              {SHORT[c]}
            </span>
            <span className="sr-only">
              {CHECKPOINT_LABELS[c]}: {done ? "explored" : active ? "exploring now" : "not yet"}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** The pill under the orb naming the area of life the current question is about. */
export function NowExploring({ current, allDone }: { current: Checkpoint | null; allDone: boolean }) {
  if (allDone) {
    return (
      <p className="now-exploring fade-in" style={{ "--c1": "#f7c6d9", "--c2": "#b4e4cc" } as React.CSSProperties}>
        <span className="now-dot" aria-hidden="true" />
        All topics explored
      </p>
    );
  }
  if (!current) return null;
  const [a, b] = TOPIC_COLORS[current];
  return (
    <p key={current} className="now-exploring fade-in" style={{ "--c1": a, "--c2": b } as React.CSSProperties}>
      <span className="now-dot" aria-hidden="true" />
      Now exploring <span className="opacity-50">·</span> <strong className="font-semibold">{CHECKPOINT_LABELS[current]}</strong>
    </p>
  );
}
