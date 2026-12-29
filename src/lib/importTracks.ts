// Importação de faixas: decodificar várias em paralelo com limite
// sensato. Medido em 2026-12-25 com 12/18 faixas estéreo de 3 min:
// o decode domina o tempo (picos ~1%); paralelo 2–3 encurta o total
// sem estourar memória, e mostrar cada faixa assim que fica pronta
// derruba o tempo até a primeira utilizável.

/**
 * Quantas faixas decodificar ao mesmo tempo. Cada faixa em voo guarda
 * o arquivo bruto + o buffer decodificado (um WAV de 3 min ≈ 31 MB +
 * 63 MB), então o limite é baixo de propósito para o celular.
 */
export function importConcurrency(
  hardwareConcurrency: number | undefined,
  fileSizes: number[],
  // WAV pelo parser rápido em workers: não guarda o arquivo bruto
  // inteiro nem reamostra, então aguenta um paralelo a mais que o
  // decodeAudioData com o mesmo tamanho de arquivo.
  fastWav = false
): number {
  if (fileSizes.length <= 1) return 1;
  const cores =
    hardwareConcurrency !== undefined &&
    Number.isFinite(hardwareConcurrency) &&
    hardwareConcurrency > 0
      ? hardwareConcurrency
      : 4;
  // Medido de novo em 2026-12-25 (12/18 faixas de 3 min): 3–4 em
  // paralelo é o ponto ótimo do total; acima disso o decode disputa
  // CPU e a primeira faixa demora mais, sem ganho no total.
  let limit = cores >= 8 ? 4 : cores >= 4 ? 3 : cores >= 2 ? 2 : 1;
  // Pelo MAIOR arquivo, não pela média: dois WAV enormes misturados
  // com vários pequenos derrubavam a média e os dois grandes iam em
  // voo juntos com outros, estourando a memória do celular.
  const maxSize = fileSizes.reduce(
    (max, size) =>
      Number.isFinite(size) && size > max ? size : max,
    0
  );
  // Arquivos brutos muito grandes (WAV longo): menos em voo por vez.
  if (maxSize > 40 * 1024 * 1024) limit = Math.min(limit, fastWav ? 3 : 2);
  else if (maxSize > 20 * 1024 * 1024 && !fastWav) limit = Math.min(limit, 3);
  return Math.max(1, Math.min(limit, fileSizes.length));
}

export interface PoolOutcome<T> {
  index: number;
  value?: T;
  error?: unknown;
}

/**
 * Executa `worker` sobre os itens com no máximo `concurrency` em voo,
 * chamando `onDone` assim que cada um termina (para a faixa aparecer
 * na mesa sem esperar as outras) e devolvendo os resultados na ordem
 * original. Erro de um item não derruba os demais.
 */
export async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>,
  onDone?: (outcome: PoolOutcome<R>) => void
): Promise<PoolOutcome<R>[]> {
  const outcomes: PoolOutcome<R>[] = new Array(items.length);
  let next = 0;
  const run = async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      try {
        const value = await worker(items[index], index);
        outcomes[index] = { index, value };
      } catch (error) {
        outcomes[index] = { index, error };
      }
      try {
        onDone?.(outcomes[index]);
      } catch {
        // Aviso de término que lança (ex.: UI) não pode derrubar a
        // importação nem deixar os demais itens sem processar.
      }
    }
  };
  // Concorrência inválida (NaN/0/negativa) vira 1; Infinity vira
  // "todos" limitado ao total. NaN antes gerava zero pistas e os
  // itens nunca eram processados.
  const requested = Number.isNaN(concurrency)
    ? 1
    : Math.floor(concurrency);
  const lanes = Math.max(
    1,
    Math.min(requested, items.length || 1)
  );
  await Promise.all(Array.from({ length: lanes }, run));
  return outcomes;
}
