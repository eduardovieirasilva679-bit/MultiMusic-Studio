/**
 * Ordem das faixas: uma ordem só para as pistas de cima e o mixer
 * de baixo. Arrastar numa superfície reordena a lista e a outra
 * reflete na hora, porque as duas leem o mesmo array de faixas.
 * A faixa na posição 0 é a principal (selo acompanha quem estiver
 * lá); reordenar não mexe em edição, volume, EQ nem saídas, que
 * são guardados por faixa/nome, não pela posição.
 */

/** Move o item `id` para `targetIndex` (limitado à lista). */
export function moveTrackToIndex<T extends { id: string }>(
  list: readonly T[],
  id: string,
  targetIndex: number
): T[] {
  const from = list.findIndex((t) => t.id === id);
  if (from < 0 || Number.isNaN(targetIndex)) return [...list];
  const to = Math.max(0, Math.min(list.length - 1, Math.round(targetIndex)));
  if (to === from) return [...list];
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

/**
 * Índice final do arrasto a partir dos centros das OUTRAS faixas
 * (sem a arrastada): quantos centros o dedo já passou. Vale para
 * o eixo vertical das pistas (centros Y) e o horizontal do mixer
 * (centros X) — a mesma conta nos dois sentidos.
 */
export function reorderTargetIndex(
  otherCenters: readonly number[],
  pointer: number
): number {
  let index = 0;
  for (const center of otherCenters) {
    if (pointer > center) index += 1;
  }
  return index;
}
