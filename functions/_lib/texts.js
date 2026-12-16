// Textos do site que a dona pode editar. Fonte única: o servidor valida por aqui e o painel monta a tela por aqui.
// "def" é o texto que já está no index.html (um teste confere que os dois batem).
export const NICHES = [
  ["making-of", "Making of", "A preparação da noiva: renda, espelho, luz suave e os últimos retoques."],
  ["cerimonia", "Cerimônia", "Votos, alianças e o caminho até o altar, na igreja e ao ar livre."],
  ["retratos", "Retratos", "Noivos e noiva em retratos naturais, em cores e em preto e branco."],
  ["familia", "Família e amigos", "Padrinhos, daminhas e convidados: a emoção de quem vive o dia junto."],
  ["festa", "Festa", "Brindes, pétalas ao vento e a turma toda comemorando."],
  ["detalhes", "Detalhes", "Alianças, buquês, flores e luzes: o que dá personalidade a cada casamento."],
  ["ensaios", "Ensaios", "Casais ao pôr do sol, com luz natural e cenários simples."],
];
export const NICHE_SLUGS = NICHES.map((n) => n[0]);

const g = (group, k, label, def, max, rows = 1) => ({ k, group, label, def, max, rows });
export const TEXTS = [
  g("Início (topo do site)", "hero_eyebrow", "Linha pequena acima do título", "ANZA Wedding · Rio Verde, Goiás", 60),
  g("Início (topo do site)", "hero_title", "Título principal", "Seu casamento, filmado como cinema.", 70),
  g("Início (topo do site)", "hero_lead", "Frase abaixo do título", "Fotografia e filmes de casamento com olhar cinematográfico, em Rio Verde e em todo o Brasil.", 200, 3),
  g("Sobre a ANZA", "sobre_eyebrow", "Linha pequena", "Sobre a ANZA", 40),
  g("Sobre a ANZA", "sobre_title", "Título", "Registrando o seu mundo, do altar à pista.", 80),
  g("Sobre a ANZA", "sobre_p", "Texto", "A ANZA faz filmes e fotografias de casamento com a calma de quem observa e o cuidado de quem edita. Cada trabalho nasce da história do casal, sem poses forçadas e sem pressa.", 400, 4),
  g("Sobre a ANZA", "sobre_1t", "Destaque 1: título", "Fotografia", 30),
  g("Sobre a ANZA", "sobre_1d", "Destaque 1: texto", "Imagens autorais, com luz natural e atenção aos detalhes.", 140, 2),
  g("Sobre a ANZA", "sobre_2t", "Destaque 2: título", "Filme", 30),
  g("Sobre a ANZA", "sobre_2d", "Destaque 2: texto", "Narrativa, som e trilha para reviver o dia inteiro em minutos.", 140, 2),
  g("Sobre a ANZA", "sobre_3t", "Destaque 3: título", "Atendimento", 30),
  g("Sobre a ANZA", "sobre_3d", "Destaque 3: texto", "Conversa próxima do primeiro contato até a entrega, em todo o Brasil.", 140, 2),
  g("Portfólio", "portfolio_eyebrow", "Linha pequena", "Portfólio", 40),
  g("Portfólio", "portfolio_title", "Título", "Cada momento, no seu nicho.", 80),
  g("Portfólio", "portfolio_p", "Texto", "Fotos separadas por tipo de evento. Toque em uma imagem para ver em tela cheia e navegar pelo nicho.", 240, 2),
  ...NICHES.flatMap(([s, t, d]) => [
    g("Portfólio · nichos", `nicho_${s}_t`, `${t}: nome do nicho`, t, 30),
    g("Portfólio · nichos", `nicho_${s}_d`, `${t}: descrição`, d, 160, 2),
  ]),
  g("Filmes", "filmes_eyebrow", "Linha pequena", "Filmes", 40),
  g("Filmes", "filmes_title", "Título", "Os filmes completos estão no YouTube.", 80),
  g("Filmes", "filmes_p", "Texto", "Assista aos casamentos na íntegra e sinta o ritmo de cada história.", 240, 2),
  g("Contato", "contato_eyebrow", "Linha pequena", "Contato", 40),
  g("Contato", "contato_title", "Título", "Vamos conversar sobre a sua data.", 80),
  g("Contato", "contato_p", "Texto", "Conte como imagina o seu dia. A resposta vem pelo WhatsApp, e seus dados não ficam guardados neste site.", 280, 3),
  g("Localização", "local_eyebrow", "Linha pequena", "Localização", 40),
  g("Localização", "local_title", "Título", "Rio Verde, Goiás, e todo o Brasil.", 80),
  g("Localização", "local_p", "Texto", "Base em Rio Verde. Filmes e fotografias em todo o Brasil.", 240, 2),
];
export const TEXT_BY_KEY = Object.freeze(Object.fromEntries(TEXTS.map((t) => [t.k, t])));
