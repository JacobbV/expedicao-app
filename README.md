# 🏍️ Expedição

**Companheiro de viagem para expedições de moto.** Monte o roteiro, saiba onde abastecer pela autonomia da sua moto, divida os gastos com quem vai junto, acompanhe o tempo no caminho e leve o roadbook na palma da mão, com ou sem sinal.

> Nome provisório. Evolução do app [Expedição Chapada](https://github.com/JacobbV/expedicao-chapada), que continua separado, só para a viagem do Jacó e do Kaique.

**Status:** em construção · **Versão atual:** 3.4.5 ([histórico](#histórico-de-versões))

## O que o app vai ter

| Versão | O que entra |
|---|---|
| **2.0** ✅ | Cadastro e login, Minhas viagens, Nova viagem, convite por link, pilotos, foto do perfil, menu lateral, tema escuro, ícone e logo |
| **3.0** ✅ | Roteiro por dias, mapa e tempo · abastecimento, checklist e gastos · diário de bordo, segurança, modo pilotando, hospedagem, pendências, revisão e fotos · roadbook e resumo |
| **4.0** | **Planejador:** saída, destino, por onde passar e km por dia; o app divide em dias, sugere pernoites e postos; importar link do Google Maps ou GPX |
| A escolher | Viagem internacional (moeda, país, fronteira, altitude, o que vestir) e avisos no caminho · comunidade (modelos “Jacó fez assim”, marcos de motociclista) · lojas (domínio próprio, termos, notificações, Play Store e App Store) |

## Tecnologia

App web instalável (PWA), em JavaScript sem build, hospedado no GitHub Pages, com login e sincronização pelo Firebase (Authentication + Firestore). Funciona offline e sincroniza quando a internet volta.

## Configuração

1. **Firebase:** crie o projeto, o Firestore (`southamerica-east1`) e ligue Authentication com **E-mail/senha** e **Google**.
2. **Regras:** copie [`firestore.rules`](firestore.rules) inteiro para **Firestore → Regras** e publique. Este arquivo não tem e-mails: cada viagem guarda os próprios membros.
3. **Configuração do app:** cole o `firebaseConfig` em [`firebase-config.js`](firebase-config.js).
4. **Domínio:** em Authentication → Configurações → Domínios autorizados, acrescente `jacobbv.github.io`.

## Estrutura dos dados

```
users/{uid}                      perfil da conta
invites/{codigo}                 convite: viagem, dono, nome e datas (abre só pelo código)
trips/{id}                       viagem: nome, datas, dias, owner, memberIds, members, invite
trips/{id}/riders/{uid}          piloto e moto na viagem
trips/{id}/checklist/{uid}       checklist de cada um
trips/{id}/expenses/{id}         gastos da viagem
trips/{id}/points|lodging|meta   mapa, hospedagem, pendências e avisos
trips/{id}/photos|photofull      fotos por dia
trips/{id}/log/{id}              diário de bordo (cada um escreve o seu)
trips/{id}/private/{uid}/prep    meus gastos (só a própria conta)
```

## Histórico de versões

| Versão | Data | O que mudou |
|---|---|---|
| **3.4.5** | 08/12/2026 | **Puxar para atualizar sem travar:** o aviso é limpo quando o sistema interrompe o toque (`touchcancel`) e some sozinho após 6 s |
| **3.4.4** | 08/12/2026 | **Puxar para atualizar** (no topo da tela, fora de mapa, janelas e Modo pilotando) · botão de imprimir do roadbook com espaço dos botões de formato e estilo |
| **3.4.3** | 08/12/2026 | **Perto do pernoite mais resistente:** até 3 tentativas automáticas com aviso na tela · 4º servidor reserva (overpass.openstreetmap.fr) · se o mapa não responder, mostra a última lista guardada com a data · botão de imprimir do roadbook só com ícone no celular (a 3.4.2 foi a correção dos botões de dia e tipo) |
| **3.4.1** | 08/12/2026 | **Postos e perto do pernoite mais leves:** consultas ao Overpass em trechos menores (70 km, 28 pontos), espera de 22 s por servidor e trava de 40 s (a espera curta da 3.3.2 derrubava consultas que o servidor ainda ia responder) · Perto do pernoite: corrigidos os botões Comer/Passear e dias (o endereço perdia a segunda parte), distância do centro da cidade, Ligar em vez de WhatsApp para telefone fixo, resposta atrasada de outro raio ignorada · botão Imprimir / PDF menor |
| **3.4.0** | 08/12/2026 | **Durante a viagem e perto do pernoite:** seção “Perto do pernoite” (pousadas, comida e passeios do OpenStreetMap via Overpass, raio de 2 a 20 km, usar como hospedagem ou marcar no mapa) · “Saí agora” e “Cheguei” por dia com hodômetro e planejado × realizado no Resumo · abastecimento rápido e cartão de abastecimentos reais por moto · diário com fotos e rastro do GPS tracejado no mapa · avisos ao grupo de saída, chegada e parada |
| **3.3.2** | 08/12/2026 | **Ajustes do roadbook e dos postos:** caderno com folha cheia, letra maior e canetas de cores variadas, títulos em caixa alta · capa e dia 1 na mesma página · notas separadas por frase · consulta de postos com espera curta e “Tentar de novo” imediato (a fila da 3.3.1 podia prender em “calculando…”) · mesmo total de km na placa e na capa |
| **3.3.1** | 08/12/2026 | **Atalhos e roadbook:** fileira de atalhos no pé de cada tela e “voltar” direto ao Início · **roadbook estilo caderno** (ou limpo), um dia por folha, caminho em duas colunas, texto justificado e horas/km em negrito, capa sem folha vazia · placa com a seta da marca · Início com mapa do dia no computador · postos consultados em fila, com novas tentativas e servidor reserva · planejado × realizado em tabela |
| **3.3.0** | 21/11/2026 | **Fechar a Chapada:** pernoite do dia mostra a hospedagem (endereço, valor, check-in, garagem, café, Navegar até lá, WhatsApp); hospedagem com **noites seguidas**; tela de Hospedagem com total e noites resolvidas; **Resumo** com km por dia e **acerto de contas** (pagou / parte / saldo / quem paga a quem), também no texto compartilhado; **Roadbook** com pontos marcados do dia e página de **contatos** (hospedagens e fichas de emergência); **📴 Preparar para ficar sem sinal** (rotas, postos, tempo, app e mapa no aparelho); service worker guarda até ~3.000 pedaços de mapa já vistos (sem baixar áreas inteiras, conforme a política de uso do OpenStreetMap) |
| **3.2.0** | 21/11/2026 | **📍 Marcar no mapa** os lugares do caminho que a busca não acha (fica em `days[].pins`); **link longo do Google Maps** vira as paradas do caminho, com a posição exata; coordenadas aceitas no caminho; conferência de distância (lugar achado longe demais fica de fora, com aviso) e busca de pontos só em volta do ponto anterior; “Conferir os pontos no mapa” no menu do dia; janelas com sombra, centralizadas no computador e por cima do mapa; passeio curto não consulta posto |
| **3.1.0** | 21/11/2026 | Tipo de dia **Estrada + passeio**; passeio com saída, caminho, km, link, trilha, terra e **cor por circuito**; caminho separado por “·” e com pontos que não são cidade (Nominatim); aviso de lugar não achado; roteiro em **lista** ou detalhado; postos buscados por trechos com servidor reserva e aviso claro quando a busca falha; **🔒 Meus gastos** (preparação privada em `private/{uid}/prep`, “exibir para o grupo”) e **importar planilha** da Expedição Chapada |
| 3.0.0 | 20/11/2026 | **Roteiro por dias** (estrada, passeio, descanso; km e horas pela estrada; aviso de dia longo com opção de dividir; chegada depois do pôr do sol; Google Maps e Waze) · **Mapa** com a rota em vermelho, 3 estilos e pontos marcados · **Tempo** do dia, hora a hora e no caminho, e clima típico · **Abastecimento** pela autonomia de cada moto, com postos do OpenStreetMap · **Checklist** com lista pronta · **Gastos** divididos com acerto de contas e planilha · **Diário de bordo** com consumo real · **Segurança** (ficha, cheguei bem, localização) · **Modo pilotando** · **Hospedagem** · **Pendências** · **Revisão das motos** · **Fotos** por dia · **Roadbook** para imprimir (A4 ou 10×15) · **Resumo** · **Novidades** (sino) · logo nova na entrada e no Sobre, kit da marca em `marca/` |
| 2.0.5 | 20/11/2026 | Ícone novo do app (placa verde com seta) na aba do navegador, na tela inicial do celular e na instalação; imagem de pré-visualização para o link no WhatsApp e nas redes; “Compartilhar o app” com WhatsApp, copiar link e compartilhar; “Convidar para esta viagem” no menu da conta |
| 2.0.4 | 20/11/2026 | **Convite por link:** WhatsApp, copiar ou compartilhar; quem abre vê a viagem e quem convidou, informa a moto e entra (se ainda não tiver conta, cria e o convite abre em seguida). Dono troca o link e remove pilotos; piloto edita a própria moto e pode sair da viagem. **Foto do perfil** (guardada pequena, aparece para os outros pilotos). Regras do Firestore atualizadas (`invites` e novas permissões de piloto) |
| 2.0.3 | 20/11/2026 | Nova navegação: menu lateral que recolhe no computador (com a lista das suas viagens), sem barra embaixo no computador; foto ou iniciais no canto abrindo o menu da conta (perfil e moto, tema, estilo, compartilhar, sobre e créditos, sair); tema **claro, escuro ou do aparelho** para Placa e Trilha; telas próprias de “Estilo e ajustes” e “Sobre e créditos”; marca do app (placa com seta) |
| 2.0.2 | 20/11/2026 | Atualização mais confiável: o app sempre confere no servidor se há arquivo novo, para não abrir com parte da versão nova e parte da antiga |
| 2.0.1 | 20/11/2026 | Tela larga (computador e tablet deitado): menu na lateral com “Desenvolvido por QYUDEV.”, viagens em grade, página da viagem, Perfil e Ajustes em duas colunas e entrada com apresentação ao lado do formulário. No celular nada muda. Links do estilo Asfalto na cor certa |
| 2.0.0-a | 20/11/2026 | Primeira versão do app: cadastro e login (e-mail e senha ou Google, com “Esqueci minha senha”), **Minhas viagens**, **+ Nova viagem** (nome, quem vai, saída, destino, datas e a sua moto), página da viagem com contagem regressiva e pilotos, Perfil (moto, consumo e tanque; sair; excluir conta), Ajustes com os 3 estilos (**Placa**, Asfalto e Trilha) e créditos. Funciona offline |
| 0.1.1 | 13/11/2026 | Configuração do projeto Firebase `expedicao-app-3041f` em `firebase-config.js` |
| 0.1.0 | 06/11/2026 | Repositório criado: página “em construção”, regras do Firestore para várias viagens com convite por link, modelo do `firebase-config.js` e plano das versões |

## Créditos

| O quê | Para quê | Licença |
|---|---|---|
| [Firebase](https://firebase.google.com) | login e sincronização | serviço do Google |
| [GitHub Pages](https://pages.github.com) | hospedagem | serviço do GitHub |
| [Overpass](https://fonts.google.com/specimen/Overpass) (Delve Withrington) | fonte principal | SIL OFL 1.1 |
| [Overpass Mono](https://fonts.google.com/specimen/Overpass+Mono) | números | SIL OFL 1.1 |
| [Caveat](https://fonts.google.com/specimen/Caveat) (Impallari Type) | letra de caneta do roadbook estilo caderno | SIL OFL 1.1 |
| [Fraunces](https://fonts.google.com/specimen/Fraunces) (Undercase Type) | títulos do estilo Trilha | SIL OFL 1.1 |
| [Google Fonts](https://fonts.google.com) | entrega das fontes | serviço do Google |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | mapa, postos e nomes de lugares · © colaboradores do OpenStreetMap | ODbL 1.0 |
| [OpenTopoMap](https://opentopomap.org) | estilo Relevo do mapa | CC BY-SA 3.0 |
| [Leaflet](https://leafletjs.com) | mapa interativo (via unpkg) | BSD-2-Clause |
| [OSRM](https://project-osrm.org) | rota pela estrada e km de cada dia (servidor público de demonstração) | BSD-2-Clause · dados ODbL |
| [Overpass API](https://overpass-api.de) e [overpass.kumi.systems](https://overpass.kumi.systems) , [overpass.private.coffee](https://overpass.private.coffee) e [overpass.openstreetmap.fr](https://overpass.openstreetmap.fr) (reservas) | postos de combustível perto da estrada | dados ODbL |
| [Nominatim](https://nominatim.org) | nome da cidade pela posição e pontos que não são cidade (cachoeira, mirante) | dados ODbL |
| [Open-Meteo](https://open-meteo.com) | previsão, clima típico e busca de cidades | CC BY 4.0 · grátis só para uso não comercial |
| [GeoNames](https://www.geonames.org) | base das cidades usada pelo Open-Meteo | CC BY 4.0 |

> **Antes de cobrar pelo app:** o Open-Meteo grátis é só para uso não comercial, e os servidores públicos do OSRM, Overpass e Nominatim têm limite de uso. Na fase das lojas, trocar por plano pago ou servidor próprio.

## Autor

Desenvolvido por **[QYUDEV.](https://jacobbv.github.io/)** · Jacó · © 2026
