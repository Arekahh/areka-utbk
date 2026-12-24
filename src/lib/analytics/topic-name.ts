/** Label yang tergabung saat diambil ("Semantik Semantik Semantik") diringkas jadi satu. */
export function cleanTopic(raw: string): string {
  const words = raw.trim().split(/\s+/).filter(Boolean);
  for (let size = 1; size <= words.length / 2; size++) {
    for (let i = 0; i + 2 * size <= words.length; ) {
      const a = words.slice(i, i + size).join(" ").toLowerCase();
      if (a === words.slice(i + size, i + 2 * size).join(" ").toLowerCase()) words.splice(i + size, size);
      else i++;
    }
  }
  return words.join(" ");
}

export const topicId = (subject: string, topic: string) => `${subject}|${topic.toLowerCase()}`;
