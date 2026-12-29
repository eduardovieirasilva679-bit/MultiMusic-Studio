/**
 * Fila serial de salvamento com geração por projeto.
 *
 * Defeitos que isto fecha:
 * - dois salvamentos ao mesmo tempo (autosave + manual, ou autosave
 *   durante a troca de música) escrevendo fora de ordem e o mais
 *   velho vencendo;
 * - excluir um projeto e um autosave pendente/em voo recriar o
 *   projeto logo depois (ressuscitar o excluído, com áudios velhos).
 *
 * Cada trabalho entra na fila e roda um por vez, na ordem. Cada
 * projeto tem uma geração: excluir (ou invalidar) sobe a geração e
 * qualquer trabalho capturado com a geração antiga aborta antes de
 * escrever — quem executa confere `isCurrent()` antes de cada escrita.
 */

export class SerialSaveQueue {
  private chain: Promise<void> = Promise.resolve();
  private generations = new Map<string, number>();

  /** Geração atual de um projeto (0 se nunca invalidado). */
  generation(projectId: string): number {
    return this.generations.get(projectId) ?? 0;
  }

  /** Invalida trabalhos pendentes/em voo deste projeto (ex.: excluir). */
  invalidate(projectId: string): number {
    const next = this.generation(projectId) + 1;
    this.generations.set(projectId, next);
    return next;
  }

  isCurrent(projectId: string, generation: number): boolean {
    return this.generation(projectId) === generation;
  }

  /**
   * Enfileira um trabalho. Roda depois de todos os anteriores, mesmo
   * se algum falhar. Devolve a promessa do próprio trabalho.
   */
  enqueue<T>(work: () => Promise<T>): Promise<T> {
    const run = this.chain.then(work, work);
    // A fila continua mesmo se este trabalho rejeitar.
    this.chain = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }
}
