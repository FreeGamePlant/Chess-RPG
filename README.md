# Chess RPG ♟️

**Chess RPG** é um projeto independente da FGP que mistura exploração em um mundo 3D, fantasia e elementos estratégicos inspirados no xadrez.

O jogador acompanha **Joker Pawn** em sua jornada pelo Reino do Xadrez, enquanto **Makemake** o acompanha. O projeto está em desenvolvimento e esta versão deve ser considerada um protótipo: sistemas, conteúdos, personagens e mecânicas ainda podem mudar.

## ✨ Estado atual

O repositório já contém a estrutura inicial de:

- Cena 3D renderizada com [Three.js](https://threejs.org/).
- Mundo de exploração e controle de personagem.
- Joker Pawn como protagonista controlável.
- Makemake como acompanhante.
- Tabuleiro lógico e representação visual das peças.
- Estrutura de regras e movimentação de xadrez, incluindo peças personalizadas.
- Sistemas iniciais de batalha, menus, diálogos e notificações.
- Sistema de áudio com efeitos sintetizados.
- Salvamento local de campanha no navegador.

> Nem todos os sistemas planejados estão finalizados ou conectados a uma experiência completa. Consulte o código e o histórico de alterações para acompanhar a evolução real do protótipo.

## 🎮 Controles atuais

| Tecla | Ação |
| --- | --- |
| **W** ou **↑** | Mover para frente |
| **S** ou **↓** | Mover para trás |
| **A** ou **←** | Mover para a esquerda |
| **D** ou **→** | Mover para a direita |
| **Shift** | Correr |
| **Esc** | Abrir ou fechar o menu de pausa |

Os movimentos são relativos à orientação da câmera. Os controles podem mudar durante o desenvolvimento.

## ▶️ Como executar

O projeto utiliza módulos JavaScript e importa o Three.js por CDN. Por isso, abra-o por meio de um servidor HTTP local em vez de abrir o arquivo `index.html` diretamente.

Uma opção simples é usar a extensão **Live Server** no Visual Studio Code:

1. Baixe ou clone este repositório.
2. Abra a pasta do projeto no Visual Studio Code.
3. Inicie o Live Server a partir do arquivo `index.html`.
4. Abra o endereço local exibido pelo servidor no navegador.

Também é possível publicar o projeto com **GitHub Pages**:

1. Abra as configurações do repositório no GitHub.
2. Entre em **Pages**.
3. Em **Build and deployment**, escolha **Deploy from a branch**.
4. Selecione a branch principal e a pasta `/(root)`.
5. Salve e aguarde a publicação.

O arquivo `index.html` está na raiz do repositório, que é a entrada do site.

## 🗂️ Organização do projeto

O código é separado por responsabilidade:

- `index.html`, `index.css` e `index.js`: estrutura, aparência e inicialização.
- `modules/core/`: estado do jogo, orquestração e salvamento.
- `modules/chess/`: tabuleiro, peças, movimentos e regras.
- `modules/characters/`: definições e modelos 3D dos personagens e peças.
- `modules/battle/`: lógica inicial de combate.
- `modules/world/`: exploração, câmera, mundo 3D e acompanhamento de aliados.
- `modules/interface/`: menus, diálogos e notificações.
- `modules/audio/`: sistema de áudio e efeitos sonoros.

## 💾 Salvamentos

Os salvamentos atuais usam o armazenamento local do navegador (`localStorage`). Isso significa que:

- O save fica no navegador e dispositivo em que foi criado.
- Limpar os dados do site pode apagar o save.
- O save não é sincronizado automaticamente entre dispositivos ou navegadores.

## 🧰 Tecnologias

- HTML5
- CSS3
- JavaScript com ES Modules
- [Three.js](https://threejs.org/) — carregado por CDN

Não há etapa de compilação ou instalação de dependências via npm configurada neste momento.

## 🧪 Testes e desenvolvimento

Este projeto está em fase de prototipagem. Uma funcionalidade presente no código não deve ser considerada totalmente validada até passar por testes no navegador.

Ao relatar um problema, informe:
- O navegador e o sistema operacional.
- O que você fez antes do problema acontecer.
- O que esperava que acontecesse.
- O que aconteceu de fato.
- Mensagens relevantes do Console do navegador, se houver.

Consulte [CONTRIBUTING.md](CONTRIBUTING.md) para orientações de contribuição e [CHANGELOG.md](CHANGELOG.md) para o registro de alterações.

## 📜 Licença e direitos autorais

Consulte [LICENSE.md](LICENSE.md). A publicação pública deste repositório não significa, por si só, que o código esteja liberado para reutilização, modificação ou redistribuição.

---

**Chess RPG** — um projeto da **FGP (Free Game Plant)**.  
Desenvolvimento independente. Em constante evolução. ♟️
