# Plano Semanal — Documento de design

Data: 2026-10-28

## Intenção e motivo

A pessoa que vai usar o app é desorganizada na rotina. O problema não é falta de lista: é perder de vista o estado das coisas. Procrastina, esquece tarefas, não percebe o que ainda falta, o que já foi feito e quando cada coisa vence.

O app é um organizador da semana para uso diário no computador. Ele mostra a semana inteira numa tela só, deixa o prazo sempre visível, quebra tarefas em checklists pequenos, acompanha metas da semana e cobra a pessoa quando algo está parado ou atrasado. Também precisa ser bonito: minimalista, mas com efeitos visuais marcantes.

## Objetivos

1. **Tudo numa janela só.** A pessoa nunca troca de janela para planejar, executar ou revisar a semana.
2. **Visão da semana no centro** (opção "A" escolhida nos mockups): sete colunas, segunda a domingo, cartões de tarefa por dia.
3. **Prazo sempre visível** em cada cartão ("vence hoje", "em 2 dias", "atrasada").
4. **Checklist dentro do cartão**, com barra de progresso, para reduzir o tamanho do primeiro passo.
5. **Metas da semana** no topo (3 a 5), ligadas às tarefas; concluir tarefas avança a meta.
6. **O que já foi feito** sempre visível: contadores de feito, atrasadas e pendentes, e uma área de concluídos da semana.
7. **Combater a procrastinação com avisos** que crescem com o atraso (ver "Avisos").
8. **Iniciar junto com o Windows** para que a pessoa não esqueça o app (é o risco de abandono que ela apontou).
9. **Visual:** minimalista e bonito, com efeitos (ver "Visual e efeitos").

## Fora do escopo (não objetivos)

- Celular e web. Uso é no computador (Windows).
- Contas, login, sincronização na nuvem, compartilhar com outras pessoas.
- Quadro livre estilo whiteboard como base. Pode vir depois como extra; a base é a grade da semana.
- Integração com calendários externos.

## Anti-objetivos (seria fracasso mesmo funcionando)

- Pessoa esquecer o app (por isso inicia com o Windows e vive na bandeja).
- Efeitos que deixem o app lento ou atrapalhem o uso diário. Os efeitos pesados ficam fora da área dos cartões.
- Avisos que gritam tudo desde o primeiro dia e viram ruído.
- Perder dados. Salvar de forma segura e contínua.

## Restrições

- Plataforma: app de desktop para Windows 10 ou superior.
- Dados locais, sem servidor. Nada sai do computador.
- Idioma da interface: português do Brasil.
- Pessoa usa mouse e teclado em tela grande.

## Decisões da pessoa (conforme ditas)

- Tela única, sem trocar de janelas.
- Disposição "A: semana no centro": sete colunas, metas no topo, feito embaixo.
- Efeitos pedidos: animação ao rolar, imagens em 3D, efeito líquido, cards minimalistas, efeitos em 3D, revelação com o mouse.
- Uso no computador.
- Avisos de atraso: card chamativo, aviso na tela e som, os três.
- Iniciar junto com o computador.
- Aparência: minimalista, mas visualmente bonito.

## Escolhas do designer (minhas, a pessoa pode trocar)

- **Tecnologia:** app de desktop com Electron, porque inicia com o Windows, fica na bandeja, dá notificações com a janela fechada e roda os mesmos efeitos de um site.
- **Armazenamento:** arquivo local no computador (por exemplo JSON na pasta de dados do usuário), com cópia de segurança automática.
- **Efeitos pesados** (3D, líquido) no cabeçalho, no fundo e em momentos de recompensa (concluir tarefa ou meta). **Cartões** ficam limpos e rápidos.
- **Revelação com o mouse:** passar o cursor sobre o cartão revela os passos do checklist e detalhes.
- **Avisos escalonados** (ver abaixo). Som discreto e com opção de desligar.
- **Criação rápida de tarefas pelo teclado** (atalho global opcional).
- **Tela "Hoje":** visão focada no dia atual, além da grade da semana, para quando a semana inteira distrair.

## Funcionamento

### Tarefas

- Campos: título, dia, prazo (dia, e hora opcional), checklist (passos), meta ligada (opcional), estado (pendente, em andamento, feita).
- Arrastar cartão entre dias muda o dia.
- Marcar passos do checklist atualiza a barra de progresso; todos os passos feitos pode concluir a tarefa (com confirmação suave).
- Tarefa feita vai para a área de concluídos da semana, sem sumir.

### Metas da semana

- 3 a 5 metas, com contagem (ex.: "Treinar 3x", "Estudar 5h").
- O progresso vem das tarefas ligadas à meta.
- Meta concluída dispara o momento de recompensa visual.

### Estados e prazo

- Cada cartão mostra o tempo restante: "vence hoje", "em 1 dia", "atrasada há 2 dias".
- Contadores fixos na tela: feito esta semana, atrasadas, pendentes.

### Avisos (escalonados, palpite de comportamento a validar com a pessoa)

1. **Perto do prazo:** cartão destacado em cor.
2. **Vence hoje:** cartão pulsa; faixa no topo ("2 tarefas vencem hoje").
3. **Atrasada:** cartão vermelho e chamativo; faixa de atrasadas; som discreto, repetido de tempos em tempos, com limite e botão para silenciar.
4. Os avisos funcionam com o app na bandeja e usam notificações do Windows quando a janela está fechada.

### Inicialização

- Opção ligada por padrão: iniciar com o Windows, abrindo na tela da semana.
- Fechar a janela manda o app para a bandeja do sistema; sair de verdade é uma ação explícita.

## Visual e efeitos

- **Linguagem visual:** minimalista, muito espaço em branco, poucos elementos, tipografia limpa, poucas cores com uma cor de destaque.
- **Cartões:** simples, bordas suaves, sem ruído visual.
- **Animação ao rolar:** transições suaves quando a pessoa rola ou troca de dia ou semana.
- **3D e líquido:** no cabeçalho e fundo, e em recompensas. Imagens e objetos em 3D como acento visual.
- **Revelação com o mouse:** detalhes aparecem ao passar o cursor.
- **Desempenho:** efeitos não podem travar. Deve haver modo reduzido (desliga efeitos pesados) para PCs mais fracos ou quando a pessoa quiser foco.

## Lacunas fechadas na revisão (minhas escolhas)

- **Virada de semana:** tarefas não feitas não somem. Elas passam para a semana nova como atrasadas, no dia de hoje, e os avisos continuam. Metas começam zeradas na semana nova, e a pessoa define as novas no início.
- **Dia e prazo:** a coluna é o dia planejado. O prazo é, por padrão, o fim desse dia; a pessoa pode definir outro prazo ou uma hora.
- **Navegação:** a tela mostra a semana atual; setas permitem ver semanas passadas (histórico de feito) e a próxima.
- **Tarefas recorrentes:** fora da primeira versão.

## O que fica para quem constrói

- Estrutura de pastas, bibliotecas de 3D e animação, formato exato do arquivo de dados.
- Paleta de cores, tipografia e desenho final dos efeitos, dentro da linha minimalista e bonita descrita acima. A pessoa aprova o visual antes de ele valer como definitivo.
- Detalhes de tela "Hoje", atalhos de teclado e regras exatas dos avisos.
- Estratégia de testes e de empacotamento do instalador para Windows.

## Perguntas em aberto

- Os avisos escalonados descritos são palpite meu; a pessoa pode ajustar quando ver funcionando.
- Tarefas recorrentes (rotina que se repete toda semana) não foram discutidas. Ficam como possível extra.
