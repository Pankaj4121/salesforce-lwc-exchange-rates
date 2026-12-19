# Live exchange rates on an Opportunity (LWC + Apex callout)

A Lightning Web Component that shows an Opportunity's Amount in other currencies, using
live rates from a public API.

## What it shows

- **LWC:** updates by itself when the Amount is edited, using Lightning Data Service
- **Apex callout:** timeout set, response checked, technical errors kept out of the UI
- **Every state handled:** loading, error, no amount, zero amount and refresh
- **Tests:** 6 Jest tests for the component and 5 Apex tests, including a timeout, a server
  error and an invalid response

## How it works

`opportunityExchangeRates` (LWC) reads the Amount and calls `ExchangeRateController` (Apex).
The controller asks the [Frankfurter API](https://frankfurter.dev) for rates from the org's
currency to USD, EUR, GBP and INR. The API needs no key or login.

## Results

| Check | Result |
|---|---|
| Jest tests | 6 of 6 passed |
| Apex tests | 5 of 5 passed |
| Coverage of `ExchangeRateController` | 100% |
| Live call from a Developer Edition org | Returned current rates |

## Run it

Use a personal Developer Edition org. You need the Salesforce CLI and Node.js.

```bash
npm install
npm test
```

```bash
sf org login web --alias rates-demo
sf project deploy start --source-dir force-app --target-org rates-demo
sf org assign permset --name Exchange_Rates_User --target-org rates-demo
sf apex run test --class-names ExchangeRateControllerTest --code-coverage --result-format human --synchronous --target-org rates-demo
```

Then open an Opportunity, choose **Setup > Edit Page**, drag **Opportunity Exchange Rates**
onto the page, save and activate.

## Known limits

- It assumes a single-currency org, where Amount is in the org's currency.
- These are daily reference rates, not trading rates, so don't use them for invoices.
- An API that needs a login should use a Named Credential instead of a Remote Site Setting.

This is a demo project. It contains no client or employer code or data.
