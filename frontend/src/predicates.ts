import {
  Change,
  Delta,
  HistoricalOrder,
  HistoricalSale,
  Location,
  OrderHistory,
  LocationHistoryResponse,
  OrderPost,
  OrderResponse,
  SaleHistory,
  SalePost,
  SaleResponse,
  User,
  VendorResponse,
} from './types';

export function isLocation(body: any): body is Location {
  return (
    body &&
    typeof body === 'object' &&
    typeof body.id === 'number' &&
    typeof body.name === 'string' &&
    (Array.isArray(body.users) || body.users === undefined) &&
    (typeof body.spendings === 'number' || body.spendings === undefined) &&
    (typeof body.revenue === 'number' || body.revenue === undefined) &&
    (typeof body.profit === 'number' || body.profit === undefined)
  );
}

export function isLocationArray(body: any): body is Location[] {
  return Array.isArray(body) && body.every(isLocation);
}

export function isUser(body: any): body is User {
  return (
    body &&
    typeof body === 'object' &&
    typeof body.id === 'number' &&
    typeof body.username === 'string' &&
    Array.isArray(body.locations) &&
    body.locations.every(isLocation)
  );
}

export function isUserArray(body: any): body is User[] {
  return Array.isArray(body) && body.every(isUser);
}

export function isOrderResponse(body: any): body is OrderResponse {
  return (
    body &&
    typeof body === 'object' &&
    typeof body.id === 'number' &&
    typeof body.name === 'string' &&
    (body.date === null || typeof body.date === 'string') &&
    typeof body.location === 'string' &&
    typeof body.pricePerItem === 'number' &&
    typeof body.quantity === 'number' &&
    typeof body.soldQuantity === 'number' &&
    typeof body.currentSalePrice === 'number' &&
    typeof body.profit === 'number' &&
    typeof body.profitPerItem === 'number' &&
    typeof body.debt === 'number' &&
    typeof body.amountPaid === 'number' &&
    typeof body.potentialProfit === 'number' &&
    Array.isArray(body.vendors) &&
    typeof body.created === 'string' &&
    typeof body.lastModifiedBy === 'string' &&
    typeof body.lastModified === 'string'
  );
}

export function isOrderResponseArray(body: any): body is OrderResponse[] {
  return Array.isArray(body) && body.every(isOrderResponse);
}

export function isOrderPost(body: any): body is OrderPost {
  return (
    body &&
    typeof body === 'object' &&
    typeof body.name === 'string' &&
    (typeof body.date === 'string' || body.date === null) &&
    typeof body.pricePerItem === 'number' &&
    typeof body.quantity === 'number' &&
    typeof body.currentSalePrice === 'number'
  );
}

export function isSaleResponse(body: any): body is SaleResponse {
  return (
    body &&
    typeof body === 'object' &&
    typeof body.id === 'number' &&
    typeof body.order === 'string' &&
    typeof body.vendor === 'string' &&
    (body.date === null || typeof body.date === 'string') &&
    typeof body.quantity === 'number' &&
    typeof body.pricePerItem === 'number' &&
    typeof body.debt === 'number' &&
    typeof body.cost === 'number' &&
    typeof body.created === 'string' &&
    typeof body.lastModifiedBy === 'string' &&
    typeof body.lastModified === 'string'
  );
}

export function isSaleResponseArray(body: any): body is SaleResponse[] {
  return Array.isArray(body) && body.every(isSaleResponse);
}

export function isSalePost(body: any): body is SalePost {
  return (
    body &&
    typeof body === 'object' &&
    typeof body.vendor === 'string' &&
    (typeof body.date === 'string' || body.date === null) &&
    typeof body.quantity === 'number' &&
    typeof body.pricePerItem === 'number' &&
    typeof body.amountPaid === 'number'
  );
}

export function isVendorResponse(body: any): body is VendorResponse {
  return (
    body &&
    typeof body === 'object' &&
    typeof body.id === 'number' &&
    typeof body.name === 'string' &&
    typeof body.location === 'string' &&
    typeof body.debt === 'number' &&
    typeof body.deleted === 'boolean'
  );
}

export function isVendorResponseArray(body: any): body is VendorResponse[] {
  return Array.isArray(body) && body.every(isVendorResponse);
}

export function isChange(body: any): body is Change {
  return (
    body &&
    typeof body === 'object' &&
    typeof body.field === 'string' &&
    (typeof body.oldValue === 'string' ||
      typeof body.oldValue === 'number' ||
      typeof body.oldValue === 'boolean' ||
      body.oldValue === null) &&
    (typeof body.newValue === 'string' ||
      typeof body.newValue === 'number' ||
      typeof body.newValue === 'boolean' ||
      body.newValue === null)
  );
}

export function isChangeArray(body: any): body is Change[] {
  return Array.isArray(body) && body.every(isChange);
}

export function isDelta(body: any): body is Delta {
  return (
    body &&
    typeof body === 'object' &&
    isChangeArray(body.changes) &&
    typeof body.lastModified === 'string'
  );
}

export function isDeltaArray(body: any): body is Delta[] {
  return Array.isArray(body) && body.every(isDelta);
}

export function isHistoricalOrder(body: any): body is HistoricalOrder {
  return (
    body &&
    typeof body === 'object' &&
    typeof body.id === 'number' &&
    typeof body.name === 'string' &&
    (body.date === null || typeof body.date === 'string') &&
    typeof body.pricePerItem === 'number' &&
    typeof body.quantity === 'number' &&
    typeof body.currentSalePrice === 'number' &&
    typeof body.deleted === 'boolean' &&
    typeof body.created === 'string' &&
    typeof body.lastModifiedBy === 'string' &&
    typeof body.lastModified === 'string'
  );
}

export function isHistoricalSale(body: any): body is HistoricalSale {
  return (
    body &&
    typeof body === 'object' &&
    typeof body.id === 'number' &&
    (body.date === null || typeof body.date === 'string') &&
    typeof body.pricePerItem === 'number' &&
    typeof body.quantity === 'number' &&
    typeof body.vendor === 'string' &&
    typeof body.amountPaid === 'number' &&
    typeof body.created === 'string' &&
    typeof body.deleted === 'boolean' &&
    typeof body.lastModifiedBy === 'string' &&
    typeof body.lastModified === 'string'
  );
}

export function isSaleHistory(body: any): body is SaleHistory {
  return (
    body &&
    typeof body === 'object' &&
    isHistoricalSale(body.first) &&
    (body.last === null || isHistoricalSale(body.last)) &&
    isDeltaArray(body.deltas)
  );
}

export function isOrderHistory(body: any): body is OrderHistory {
  return (
    body &&
    typeof body === 'object' &&
    isHistoricalOrder(body.first) &&
    (body.last === null || isHistoricalOrder(body.last)) &&
    isDeltaArray(body.deltas) &&
    isSaleHistoryArray(body.sales)
  );
}

export function isOrderHistoryArray(body: any): body is OrderHistory[] {
  return Array.isArray(body) && body.every(isOrderHistory);
}

export function isLocationHistoryResponse(body: any): body is LocationHistoryResponse {
  return body && typeof body === 'object' && isOrderHistoryArray(body.results) &&
    body.pagination && typeof body.pagination.page === 'number' &&
    typeof body.pagination.total === 'number' && typeof body.pagination.hasNext === 'boolean';
}

export function isSaleHistoryArray(body: any): body is SaleHistory[] {
  return Array.isArray(body) && body.every(isSaleHistory);
}
