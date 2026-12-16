# Dimensionamento preliminar — Garanhuns/PE

**Data de referência da análise:** 15/12/2026 · **CNPJ setorial disponível:** outubro/2026 · **Uso:** orientação para pesquisa, não previsão de vendas

## O que os dados dizem — e o que não dizem

Uma agregação da base aberta de CNPJ da Receita Federal, publicada pelo apipj, conta **11.707 estabelecimentos ativos** em Garanhuns em outubro de 2026 (11.027 matrizes e o restante filiais); 54,3% das matrizes ativas são MEI. Cada estabelecimento é contado pelo município e CNAE principal. Filiais podem aparecer junto com matrizes e o mesmo grupo pode ter mais de um estabelecimento. [Fonte e metodologia do recorte municipal](https://apipj.com.br/municipios/pe/garanhuns)

Isso **não significa 11.707 clientes possíveis**. O número inclui MEIs, empresas sem equipe, negócios que não precisam do produto, entidades, cadastros de atividade principal e filiais. O Mapa de Empresas federal é atualizado mensalmente e permite filtrar dados por município, natureza jurídica, porte e MEI; para a versão final do plano, salvar a extração oficial com filtros, data e definições. [Repositório oficial de dados do MEMP](https://www.gov.br/memp/pt-br/acesso-a-informacao/dados-abertos/repositorio-de-dados-abertos) · [Como consultar e exportar os dados](https://www.gov.br/pt-br/servicos/mapa-de-empresa)

## Recortes de CNAE que ajudam a formar a amostra

Contagem de estabelecimentos ativos por CNAE principal, na carga de outubro de 2026. São possíveis grupos de entrevista, não estimativas de compradores qualificados.

| CNAE principal | Atividade | Estabelecimentos |
|---|---|---:|
| 8630-5/03 | Atividade médica ambulatorial restrita a consultas | 106 |
| 8630-5/04 | Atividade odontológica | 87 |
| 8599-6/04 | Treinamento em desenvolvimento profissional e gerencial | 138 |
| 8219-9/99 | Preparação de documentos e apoio administrativo | 166 |
| 7020-4/00 | Consultoria em gestão empresarial | Não consta entre as 40 maiores; extrair da base filtrada |
| 6920-6/01 | Atividades de contabilidade | Não consta entre as 40 maiores; extrair da base filtrada |
| 6911-7/01 | Serviços advocatícios | Não consta entre as 40 maiores; extrair da base filtrada |
| 4781-4/00 | Comércio varejista de roupas e acessórios | 512 |
| 4712-1/00 | Minimercados, mercearias e armazéns | 271 |

Os dados de saúde mostram um pool local concreto para entrevistar sem justificar, por si só, começar por saúde. O produto inicial de clínica deve evitar dados clínicos; primeiro pesquisar rotina de captação, agenda administrativa, confirmações e retorno. Para comércio, estudar fluxo de vendas, cadastro, reposição e pós-venda; cada subsegmento tem necessidades diferentes.

## Mercado alcançável para o teste — cálculo de triagem

Para planejar a primeira rodada, usar uma **lista operacional de 40 organizações**: 10 clínicas/consultórios, 8 contabilidades, 6 escritórios jurídicos, 8 consultorias/serviços B2B, 8 comércios. Isso é uma meta de prospecção para pesquisa, não um resultado estatístico nem um universo completo. A composição pode mudar após o primeiro contato e revisão das bases.

Aplicar no máximo 3 tentativas de convite por organização, em horários/canais públicos e sem automação indiscriminada. A meta de entrevistas continua 12–18, com ao menos 2 papéis por tipo quando possível (decisor e usuário), e registro de recusas/ausências para não confundir acessibilidade com demanda.

### Cenários SOM para pensar em capacidade, não para prever venda

Usando a base demonstrativa do simulador, a R$ 299/mês por cliente, antes de implantação, impostos, inadimplência e cancelamento:

| Clientes pagantes | Proporção sobre uma lista de 40 convites | MRR nominal |
|---:|---:|---:|
| 3 | 7,5% | R$ 897 |
| 5 | 12,5% | R$ 1.495 |
| 10 | 25% | R$ 2.990 |

Esses valores são cenários aritméticos. A lista de convite não é o mercado total e a taxa de conversão não foi observada. O preço de R$ 299 é apenas um parâmetro inicial do simulador; deve ser testado com propostas reais.

## Prioridade de pesquisa sugerida

### Onda A — comparar operações com contato frequente e agenda

Entrevistar clínicas/consultórios e serviços B2B em paralelo. Para saúde, focar recepção, agendamento administrativo, confirmação, retorno, faltas e entrada de contatos; não solicitar nem inserir dados de pacientes no protótipo. Para serviços B2B, acompanhar lead → reunião → proposta → entrega → renovação.

### Onda B — testar canal e parceiro-distribuidor

Entrevistar escritórios de contabilidade como potenciais usuários do CRM e também como parceiros de implantação/indicação de serviços complementares. Separar claramente os dois papéis: um escritório pode não comprar a plataforma para si, mas indicar clientes, ou o contrário.

### Onda C — explorar ciclos e integrações

Advocacia, comércio e energia solar entram após mapear ferramentas já usadas, volume de oportunidades e exigências de operação. No caso jurídico, o piloto cobre somente CRM e rotinas administrativas. Em energia solar, separar integrador/vendedor de engenharia e instalação.

## Divergências entre fontes e procedimento para fechar o número

Contagens comerciais online divergem porque algumas contam estabelecimentos e outras matrizes; algumas incluem MEI, filial, CNAEs secundários ou atualizações de meses diferentes. Não misturar esses totais em uma projeção. O ponto de partida deste relatório é uma página agregadora que declara carga de outubro/2026 e fonte subjacente na Receita Federal. Deve ser substituída ou conferida por exportação oficial do Mapa de Empresas e bases públicas CNPJ, registrando:

1. mês/data de referência e data de extração;
2. empresas (matrizes) versus estabelecimentos (matrizes + filiais);
3. situação ativa, porte, natureza jurídica e optante MEI;
4. CNAE principal e secundário (evitar contagem dupla);
5. município de endereço, código IBGE e municípios vizinhos selecionados;
6. critérios de elegibilidade observados em entrevistas (equipe, processo, orçamento, dor e canal de compra).

## Próximo passo operacional

Baixar/exportar do Mapa de Empresas federal as contagens de empresas abertas e ativas por município, porte e natureza jurídica; para a segmentação por CNAE, consultar a base pública do CNPJ da Receita Federal. Depois, limpar e deduplicar a lista de organizações, priorizar 40 convites e registrar o resultado das entrevistas. Somente então estimar TAM/SAM com filtros de elegibilidade e recalibrar o cenário financeiro.

