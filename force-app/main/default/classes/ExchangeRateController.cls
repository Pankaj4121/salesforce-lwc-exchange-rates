/**
 * Gets the latest exchange rates for the org's currency from a public API.
 */
public with sharing class ExchangeRateController {

    private static final String ENDPOINT = 'https://api.frankfurter.dev/v1/latest';
    private static final Integer TIMEOUT_MS = 10000;
    private static final List<String> CURRENCIES = new List<String>{ 'USD', 'EUR', 'GBP', 'INR' };

    @TestVisible
    private static final String USER_MESSAGE = 'Exchange rates are not available right now. Please try again.';

    public class RateResult {
        @AuraEnabled public String baseCurrency;
        @AuraEnabled public String rateDate;
        @AuraEnabled public List<Rate> rates = new List<Rate>();
    }

    public class Rate {
        @AuraEnabled public String currencyCode;
        @AuraEnabled public Decimal value;
    }

    @AuraEnabled(cacheable=true)
    public static RateResult getRates() {
        try {
            String baseCurrency = UserInfo.getDefaultCurrency();
            HttpResponse response = new Http().send(buildRequest(baseCurrency));
            if (response.getStatusCode() != 200) {
                throw new CalloutException('Unexpected status: ' + response.getStatusCode());
            }
            return parse(response.getBody(), baseCurrency);
        } catch (Exception e) {
            // Keep the technical detail in the log and show users a plain message
            System.debug(LoggingLevel.ERROR, 'Exchange rate request failed: ' + e.getMessage());
            AuraHandledException friendly = new AuraHandledException(USER_MESSAGE);
            friendly.setMessage(USER_MESSAGE);
            throw friendly;
        }
    }

    private static HttpRequest buildRequest(String baseCurrency) {
        HttpRequest request = new HttpRequest();
        request.setMethod('GET');
        request.setTimeout(TIMEOUT_MS);
        request.setEndpoint(
            ENDPOINT + '?base=' + baseCurrency + '&symbols=' + String.join(targetCurrencies(baseCurrency), ',')
        );
        return request;
    }

    private static List<String> targetCurrencies(String baseCurrency) {
        List<String> targets = new List<String>();
        for (String code : CURRENCIES) {
            if (code != baseCurrency) {
                targets.add(code);
            }
        }
        return targets;
    }

    private static RateResult parse(String body, String baseCurrency) {
        Map<String, Object> payload = (Map<String, Object>) JSON.deserializeUntyped(body);
        Map<String, Object> rateByCode = (Map<String, Object>) payload.get('rates');
        if (rateByCode == null) {
            throw new CalloutException('The response has no rates');
        }

        RateResult result = new RateResult();
        result.baseCurrency = baseCurrency;
        result.rateDate = (String) payload.get('date');
        for (String code : targetCurrencies(baseCurrency)) {
            if (rateByCode.get(code) != null) {
                Rate rate = new Rate();
                rate.currencyCode = code;
                rate.value = Decimal.valueOf(String.valueOf(rateByCode.get(code)));
                result.rates.add(rate);
            }
        }
        return result;
    }
}
