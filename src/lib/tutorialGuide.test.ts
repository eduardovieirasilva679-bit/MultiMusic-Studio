import { TUTORIAL_TOPICS, tutorialTopic } from "./tutorialGuide";

describe("tutorial interativo por página", () => {
  it("menu do tutorial tem só os quatro pedidos, nessa ordem", () => {
    const menuIds = ["novo", "salvos", "aovivo", "criar"] as const;
    expect(menuIds.map((id) => tutorialTopic(id).label)).toEqual([
      "Novo projeto",
      "Projetos salvos",
      "Modo ao vivo",
      "Criar faixa",
    ]);
  });
  it("cobre as páginas da mesa e todo tópico tem passos", () => {
    expect(
      TUTORIAL_TOPICS.filter((t) => t.group === "mesa").map((t) => t.id)
    ).toEqual(["edicoes", "tempo", "eq", "saidas", "projeto"]);
    for (const topic of TUTORIAL_TOPICS) {
      expect(topic.steps.length).toBeGreaterThan(0);
      for (const step of topic.steps) {
        expect(step.title.length).toBeGreaterThan(2);
        expect(step.body.length).toBeGreaterThan(10);
      }
    }
    expect(tutorialTopic("eq").steps[0].sel).toContain("eq-channel-list");
  });
});
