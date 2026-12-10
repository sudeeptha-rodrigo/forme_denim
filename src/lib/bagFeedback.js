export function getBagUpdateMessages({ priceChangeCount, stockAdjustCount }) {
  const messages = {};

  if (priceChangeCount > 0) {
    messages.price = priceChangeCount === 1
      ? 'The price of one item in your bag has changed.'
      : `Prices have changed for ${priceChangeCount} items in your bag.`;
  }

  if (stockAdjustCount > 0) {
    messages.stock = stockAdjustCount === 1
      ? 'We adjusted the quantity of one item based on availability.'
      : `We adjusted quantities for ${stockAdjustCount} items based on availability.`;
  }

  return messages;
}
