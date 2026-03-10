class OrderMapper {
  /**
   * Transforma o corpo da requisição (formato recebido) para o formato de banco de dados.
   * @param {Object} requestBody - Corpo da requisição (ex: { numeroPedido, valorTotal, dataCriacao, items })
   * @returns {Object} Objeto no formato do banco: { orderId, value, creationDate, items: [{ productId, quantity, price }] }
   */
  static toDatabase(requestBody) {
    const { numeroPedido, valorTotal, dataCriacao, items } = requestBody;

    return {
      orderId: numeroPedido,
      value: valorTotal,
      creationDate: new Date(dataCriacao).toISOString(),
      items: items.map(item => ({
        productId: parseInt(item.idItem),
        quantity: item.quantidadeItem,
        price: item.valorItem
      }))
    };
  }

  /**
   * Transforma os dados do banco (pedido + itens) para o formato de resposta da API.
   * @param {Object} orderRow - Linha da tabela Order (contém orderId, value, creationDate)
   * @param {Array} itemsRows - Linhas da tabela Items (cada uma com productId, quantity, price)
   * @returns {Object} Objeto no formato de resposta: { orderId, value, creationDate, items: [...] }
   */
  static toResponse(orderRow, itemsRows) {
    return {
      orderId: orderRow.orderid,
      value: parseFloat(orderRow.value),
      creationDate: orderRow.creationDate,
      items: itemsRows.map(item => ({
        productId: item.productid,
        quantity: item.quantity,
        price: parseFloat(item.price)
      }))
    };
  }

  /**
   * Utilitário para extrair apenas os dados de atualização (usado no PUT).
   * @param {Object} requestBody 
   * @returns {Object} Mesmo formato de toDatabase, sem validações adicionais.
   */
  static toUpdate(requestBody) {
    return this.toDatabase(requestBody);
  }
}

module.exports = OrderMapper;