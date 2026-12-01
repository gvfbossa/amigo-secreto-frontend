export function participationLink(origin: string, id: string): string {
  return `${origin}/grupos/${encodeURIComponent(id)}`;
}
// The backend handoff explicitly prohibits credentials in URLs, including fragments.
export function individualLink(origin: string): string {
  return `${origin}/meu-segredo`;
}
