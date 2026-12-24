import {
  APP_ITEMS,
  APP_LOCATIONS,
  NEXT_ORDER_DETAIL,
  NEXT_SALE_DETAIL,
} from '../../src/consts/urls';
import {
  addItem,
  addSale,
  forItemClick,
  forSaleClick,
} from '../support/helpers';
import { createTestName } from '../support/test-data';

describe('amounts due', () => {
  beforeEach(() => {
    cy.adminLogin();
    cy.visit(APP_LOCATIONS);
    cy.dataCy('home-locations-button').first().click();
    cy.url().should('include', APP_ITEMS);
  });

  it('refuses to delete an item that is still owed money', () => {
    const itemName = createTestName('Owed Item');
    addItem(itemName, 10, 100, 150);
    addSale(itemName, createTestName('Owing Vendor'), 2, 150, 100);
    cy.dataCy('sales-back-to-items-button').click();

    cy.intercept('DELETE', `${NEXT_ORDER_DETAIL}/*`).as('deleteItem');
    forItemClick(itemName, '[data-testid="items-delete-button"]');
    cy.dataCy('delete-confirm-button').click();
    cy.wait('@deleteItem').its('response.statusCode').should('eq', 400);
    cy.contains('Rs 200 is still due on this item').should('be.visible');
  });

  it('refuses a sale edit when the sale changed after the form opened', () => {
    const itemName = createTestName('Stale Sale Item');
    const vendorName = createTestName('Stale Vendor');
    addItem(itemName, 10, 100, 150);
    addSale(itemName, vendorName, 2, 150, 0);

    cy.intercept('GET', `${NEXT_SALE_DETAIL}/*`).as('loadSale');
    forSaleClick(vendorName, '[data-testid="sales-edit-button"]');
    cy.wait('@loadSale').then(({ response }) => {
      const sale = response?.body;
      cy.request('PATCH', `${NEXT_SALE_DETAIL}/${sale.id}`, {
        vendor: vendorName,
        date: sale.date,
        quantity: 2,
        pricePerItem: 150,
        amountPaid: 300,
        lastModified: sale.lastModified,
      });
    });

    cy.intercept('PATCH', `${NEXT_SALE_DETAIL}/*`).as('staleEdit');
    cy.dataCy('update-button').click();
    cy.wait('@staleEdit').its('response.statusCode').should('eq', 409);
    cy.contains('Someone else changed this record').should('be.visible');
  });
});
