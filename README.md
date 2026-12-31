# Investimento em Moedas (v1.0)
Página única para registrar compras de moeda (Wise), acompanhar lucro ou perda, planejar vendas com meta de lucro e comparar moedas no dia.
- **Compra:** digite o valor em reais ou a quantidade recebida; o outro campo é calculado. Taxa da Wise e IOF (em R$) saem do valor antes da conversão.
- **Cotação da Wise:** digitada por você (na compra e, para o dia, na tabela de posições). O letreiro do rodapé mostra a referência do Banco Central, não a Wise.
- **Venda:** pela cotação de hoje ou ao atingir uma meta (%) de lucro, com aviso (só com a página aberta). Vendas registradas atualizam o saldo e o resultado realizado.
- **Comparar:** quanto cada moeda entrega por real, variações e posição nos últimos 12 meses.
- **Taxas de venda, IOF e custo de compra iniciais são exemplos**: ajuste aos valores reais.
- **Fase 2:** gráficos, padrões, radar e relatórios continuam em `fase-2-graficos/` (versão 0.5).
## Rodar e publicar
`npm test` (Node 18+); `python3 -m http.server 8000` e abra http://localhost:8000. No GitHub Pages: envie esta pasta inteira para um repositório e ative Pages em Settings → Pages (branch main, pasta root).
## Fase 2 (gráficos)
Coloque a pasta da versão 0.5 (gráficos, padrões, radar, relatórios) dentro de `fase-2-graficos/` para o link no fim da página funcionar.
