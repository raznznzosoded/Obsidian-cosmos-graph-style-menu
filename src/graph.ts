export interface GraphNode {
  path: string;
  name: string;
  folder: string;
  degree: number;
}
export interface GraphData {
  nodes: GraphNode[];
  edges: [number, number][];
  folders: string[];
  total: number;
}
export interface NoteInput { path: string; basename: string }

export function folderOf(path: string): string {
  const end = path.lastIndexOf("/");
  return end < 0 ? "/" : path.slice(0, end);
}

export function buildGraph(
  files: NoteInput[],
  links: Record<string, Record<string, number>>,
  options: { query: string; folder: string; maxNodes: number; showOrphans: boolean },
): GraphData {
  const query = options.query.trim().toLocaleLowerCase();
  const all = files.map(file => ({
    path: file.path, name: file.basename, folder: folderOf(file.path), degree: 0,
  })).sort((a, b) => a.path.localeCompare(b.path));
  const byPath = new Map(all.map(node => [node.path, node]));
  const pairs: [string, string][] = [];
  const seen = new Set<string>();
  for (const [source, targets] of Object.entries(links)) {
    if (!byPath.has(source)) continue;
    for (const target of Object.keys(targets)) {
      if (source === target || !byPath.has(target)) continue;
      const pair = [source, target].sort() as [string, string];
      const key = JSON.stringify(pair);
      if (seen.has(key)) continue;
      seen.add(key);
      pairs.push(pair);
      byPath.get(source)!.degree++;
      byPath.get(target)!.degree++;
    }
  }
  const filtered = all.filter(node =>
    (!query || node.path.toLocaleLowerCase().includes(query)) &&
    (!options.folder || node.folder === options.folder || (options.folder !== "/" && node.folder.startsWith(`${options.folder}/`))) &&
    (options.showOrphans || node.degree > 0),
  );
  const nodes = filtered.slice(0, Math.max(1, options.maxNodes));
  const indices = new Map(nodes.map((node, i) => [node.path, i]));
  const edges: [number, number][] = [];
  for (const [a, b] of pairs) {
    const ai = indices.get(a), bi = indices.get(b);
    if (ai !== undefined && bi !== undefined) edges.push([ai, bi]);
  }
  return { nodes, edges, folders: [...new Set(nodes.map(node => node.folder))].sort(), total: filtered.length };
}

export function hash(text: string): number {
  let value = 2166136261;
  for (let i = 0; i < text.length; i++) value = Math.imul(value ^ text.charCodeAt(i), 16777619);
  return value >>> 0;
}

/** Stable pseudo-random values: opening the graph does not reshuffle your vault. */
export function random(seed: number): () => number {
  let value = seed;
  return () => {
    value = (value + 0x6d2b79f5) | 0;
    let n = Math.imul(value ^ (value >>> 15), 1 | value);
    n ^= n + Math.imul(n ^ (n >>> 7), 61 | n);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}
