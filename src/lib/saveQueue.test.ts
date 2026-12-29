import { SerialSaveQueue } from "./saveQueue";

describe("fila serial de salvamento com geração", () => {
  it("roda um trabalho por vez, na ordem, mesmo com falha no meio", async () => {
    const queue = new SerialSaveQueue();
    const order: string[] = [];
    const slow = queue.enqueue(async () => {
      await new Promise((r) => setTimeout(r, 20));
      order.push("a");
    });
    const failing = queue.enqueue(async () => {
      order.push("b");
      throw new Error("falhou");
    });
    const last = queue.enqueue(async () => {
      order.push("c");
    });
    await slow;
    await expect(failing).rejects.toThrow("falhou");
    await last;
    expect(order).toEqual(["a", "b", "c"]);
  });

  it("excluir invalida o autosave capturado antes (não ressuscita)", async () => {
    const queue = new SerialSaveQueue();
    const generation = queue.generation("projeto-1");
    let wrote = false;
    const pending = queue.enqueue(async () => {
      // Trabalho em voo confere a geração antes de escrever.
      if (!queue.isCurrent("projeto-1", generation)) return;
      wrote = true;
    });
    queue.invalidate("projeto-1");
    await pending;
    expect(wrote).toBe(false);
    // Trabalho novo, capturado depois da invalidação, vale.
    const fresh = queue.generation("projeto-1");
    expect(queue.isCurrent("projeto-1", fresh)).toBe(true);
    expect(queue.isCurrent("outro", 0)).toBe(true);
  });
});
