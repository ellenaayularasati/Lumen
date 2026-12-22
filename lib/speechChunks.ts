// Splits a reply into pieces for the voice. The first piece is short so speech
// starts quickly; later pieces can be longer because they are generated while
// the earlier ones play (the voice is produced at roughly twice playback speed).

const FIRST_PIECE_MAX = 48;

export function speechChunks(text: string): string[] {
  const sentences = text.match(/[^.!?]+[.!?]+["')\]]*|[^.!?]+$/g)?.map((s) => s.trim()).filter(Boolean) ?? [text];

  // Every sentence ends a piece, so the pause after a full stop is controlled
  // by the app (see lib/tts.ts). Long sentences are also split at commas,
  // semicolons and dashes when needed to keep the voice ahead of playback.
  const chunks: string[] = [];
  let spoken = 0;
  for (const sentence of sentences) {
    const clauses = sentence.split(/(?<=[,;:—])\s+/).filter(Boolean);
    let current = "";
    for (const clause of clauses) {
      const limit = chunks.length === 0 ? FIRST_PIECE_MAX : Math.max(FIRST_PIECE_MAX, spoken * 1.6);
      if (current && current.length + 1 + clause.length > limit) {
        chunks.push(current);
        spoken += current.length;
        current = clause;
      } else {
        current = current ? `${current} ${clause}` : clause;
      }
    }
    if (current) {
      chunks.push(current);
      spoken += current.length;
    }
  }
  return chunks.length > 0 ? chunks : [text];
}
