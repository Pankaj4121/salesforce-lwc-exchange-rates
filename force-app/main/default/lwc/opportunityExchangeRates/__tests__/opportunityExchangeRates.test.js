import { createElement } from 'lwc';
import OpportunityExchangeRates from 'c/opportunityExchangeRates';
import { getRecord } from 'lightning/uiRecordApi';
import { refreshApex } from '@salesforce/apex';
import getRates from '@salesforce/apex/ExchangeRateController.getRates';

jest.mock(
    '@salesforce/apex/ExchangeRateController.getRates',
    () => {
        const { createApexTestWireAdapter } = require('@salesforce/sfdx-lwc-jest');
        return { default: createApexTestWireAdapter(jest.fn()) };
    },
    { virtual: true }
);
jest.mock('@salesforce/apex', () => ({ refreshApex: jest.fn(() => Promise.resolve()) }), { virtual: true });

const RATES = {
    baseCurrency: 'USD',
    rateDate: '2026-01-15',
    rates: [
        { currencyCode: 'EUR', value: 0.9 },
        { currencyCode: 'INR', value: 90 }
    ]
};
const opportunity = (amount) => ({ apiName: 'Opportunity', fields: { Amount: { value: amount } } });
const flush = () => new Promise((resolve) => setTimeout(resolve));

describe('c-opportunity-exchange-rates', () => {
    let element;
    const find = (selector) => element.shadowRoot.querySelector(selector);
    const findAll = (selector) => [...element.shadowRoot.querySelectorAll(selector)];

    beforeEach(() => {
        element = createElement('c-opportunity-exchange-rates', { is: OpportunityExchangeRates });
        element.recordId = '006000000000001';
        document.body.appendChild(element);
    });

    afterEach(() => {
        document.body.removeChild(element);
        jest.clearAllMocks();
    });

    it('shows a spinner until both the record and the rates arrive', async () => {
        getRecord.emit(opportunity(1000));
        await flush();
        expect(find('lightning-spinner')).not.toBeNull();

        getRates.emit(RATES);
        await flush();
        expect(find('lightning-spinner')).toBeNull();
    });

    it('shows the amount in each currency', async () => {
        getRecord.emit(opportunity(1000));
        getRates.emit(RATES);
        await flush();

        const amounts = findAll('lightning-formatted-number').map((n) => [n.currencyCode, n.value]);
        expect(amounts).toEqual([
            ['EUR', 900],
            ['INR', 90000]
        ]);
        expect(find('[data-id="rate-date"]').textContent).toContain('2026-01-15');
    });

    it('updates when the amount changes', async () => {
        getRates.emit(RATES);
        getRecord.emit(opportunity(1000));
        await flush();
        getRecord.emit(opportunity(2000));
        await flush();

        expect(findAll('lightning-formatted-number')[0].value).toBe(1800);
    });

    it('treats zero as an amount, and blank as no amount', async () => {
        getRates.emit(RATES);
        getRecord.emit(opportunity(0));
        await flush();
        expect(find('[data-id="no-amount"]')).toBeNull();

        getRecord.emit(opportunity(null));
        await flush();
        expect(find('[data-id="no-amount"]')).not.toBeNull();
    });

    it('shows the message from Apex when the rates fail', async () => {
        getRecord.emit(opportunity(1000));
        getRates.error({ message: 'Please try again.' });
        await flush();

        expect(find('[data-id="error"]').textContent).toBe('Please try again.');
        expect(find('lightning-spinner')).toBeNull();
    });

    it('asks for new rates when refresh is clicked', async () => {
        getRecord.emit(opportunity(1000));
        getRates.emit(RATES);
        await flush();

        find('lightning-button-icon').click();
        await flush();

        expect(refreshApex).toHaveBeenCalledTimes(1);
        expect(find('lightning-spinner')).toBeNull();
    });
});
