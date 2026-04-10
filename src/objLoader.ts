export type Mesh = {
  positions: number[];
  normals: number[];
  indices: number[];
};

export async function loadOBJ(url: string): Promise<Mesh> {
  const res = await fetch(url);
  const text = await res.text();

  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  const tempPos: number[][] = [];
  const tempNorm: number[][] = [];

  const lines = text.split("\n");

  for (const line of lines) {
    const parts = line.trim().split(/\s+/);

    if (parts[0] === "v") {
      tempPos.push([
        parseFloat(parts[1]),
        parseFloat(parts[2]),
        parseFloat(parts[3]),
      ]);
    }

    if (parts[0] === "vn") {
      tempNorm.push([
        parseFloat(parts[1]),
        parseFloat(parts[2]),
        parseFloat(parts[3]),
      ]);
    }

    if (parts[0] === "f") {
      for (let i = 1; i <= 3; i++) {
        const v0 = tempPos[parseInt(parts[1].split("/")[0]) - 1];
        const v1 = tempPos[parseInt(parts[2].split("/")[0]) - 1];
        const v2 = tempPos[parseInt(parts[3].split("/")[0]) - 1];

        const normal = computeFaceNormal(v0, v1, v2);

        positions.push(...v0, ...v1, ...v2);

        // misma normal para los 3 vértices
        normals.push(...normal, ...normal, ...normal);

        indices.push(indices.length, indices.length + 1, indices.length + 2);
      }
    }
  }

  return { positions, normals, indices };
}
function computeFaceNormal(v0: number[], v1: number[], v2: number[]) {
  const a = [
    v1[0] - v0[0],
    v1[1] - v0[1],
    v1[2] - v0[2],
  ];

  const b = [
    v2[0] - v0[0],
    v2[1] - v0[1],
    v2[2] - v0[2],
  ];

  const n = [
    a[1]*b[2] - a[2]*b[1],
    a[2]*b[0] - a[0]*b[2],
    a[0]*b[1] - a[1]*b[0],
  ];

  const len = Math.hypot(n[0], n[1], n[2]) || 1;

  return [n[0]/len, n[1]/len, n[2]/len];
}