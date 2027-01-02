# Investimento em Moedas (v2)
Quadro principal **Conversão** com três subquadros:
- **Compra:** Moeda a comprar (sigla + minibandeira) → Câmbio (automático, editável) → Moeda de pgto → Quantidade → Taxa → IOF → Custo total → Data. Digite a quantidade **ou** o custo total; o outro é calculado. Taxa e IOF são na moeda de pagamento (IOF em valor ou %).
- **Análises entre moedas:** compara várias moedas na sua moeda de pagamento: câmbio, quanto recebe, variações, posição em 12 meses e quantas janelas de ~1 mês superaram o custo de ida e volta.
- **Venda:** posições, lucro/perda (verde/vermelho claro), venda ao câmbio atual ou meta de lucro (%), com aviso e registro da venda.
Cotação de referência: Banco Central (PTAX) e BCE (Frankfurter). A cotação da Wise é digitada por você. **Taxas e IOF padrão são exemplos**: confirme os valores vigentes.
As minibandeiras vêm do flagcdn.com (precisam de internet); sem elas, aparece só a sigla.
## Rodar e publicar
`npm test` (Node 18+) e `python3 -m http.server 8000`. No GitHub Pages: substitua TODOS os arquivos do repositório por esta pasta (o `index.html` na raiz) e abra com Ctrl+F5.
