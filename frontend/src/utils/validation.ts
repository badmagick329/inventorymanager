export function validateQuantity(value: string) {
  const quantity = Number(value);
  if (Number.isFinite(quantity) && !Number.isInteger(quantity)) {
    return 'Please enter a whole number.';
  }
  return (
    (Number.isFinite(quantity) && quantity >= 1) ||
    'Please enter a number of at least 1.'
  );
}
