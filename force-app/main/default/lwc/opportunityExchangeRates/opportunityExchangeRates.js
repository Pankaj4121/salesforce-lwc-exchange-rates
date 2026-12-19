import { LightningElement, api, wire } from 'lwc';
import { getRecord, getFieldValue } from 'lightning/uiRecordApi';
import { refreshApex } from '@salesforce/apex';
import getRates from '@salesforce/apex/ExchangeRateController.getRates';
import AMOUNT_FIELD from '@salesforce/schema/Opportunity.Amount';

const RECORD_ERROR = 'This opportunity could not be loaded.';
const RATES_ERROR = 'Exchange rates are not available right now. Please try again.';

export default class OpportunityExchangeRates extends LightningElement {
    @api recordId;

    isRefreshing = false;
    wiredRates = {};

    // Updates by itself when the Amount is edited on the page
    @wire(getRecord, { recordId: '$recordId', fields: [AMOUNT_FIELD] })
    opportunity = {};

    // Keep the whole wired value: refreshApex needs it
    @wire(getRates)
    handleRates(value) {
        this.wiredRates = value;
    }

    get isLoading() {
        const recordPending = !this.opportunity.data && !this.opportunity.error;
        const ratesPending = !this.wiredRates.data && !this.wiredRates.error;
        return this.isRefreshing || recordPending || ratesPending;
    }

    get errorMessage() {
        if (this.opportunity.error) {
            return RECORD_ERROR;
        }
        if (this.wiredRates.error) {
            return this.wiredRates.error.body?.message ?? RATES_ERROR;
        }
        return undefined;
    }

    get amount() {
        return getFieldValue(this.opportunity.data, AMOUNT_FIELD);
    }

    get hasNoAmount() {
        return this.amount === null || this.amount === undefined;
    }

    get rateDate() {
        return this.wiredRates.data.rateDate;
    }

    get convertedAmounts() {
        return this.wiredRates.data.rates.map((rate) => ({
            currencyCode: rate.currencyCode,
            labelKey: `${rate.currencyCode}-label`,
            amount: this.amount * rate.value
        }));
    }

    async handleRefresh() {
        this.isRefreshing = true;
        try {
            await refreshApex(this.wiredRates);
        } finally {
            this.isRefreshing = false;
        }
    }
}
