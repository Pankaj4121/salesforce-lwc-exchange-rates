@IsTest
private class ExchangeRateControllerTest {

    private static final String GOOD_BODY =
        '{"amount":1.0,"base":"XXX","date":"2026-01-15","rates":{"USD":1.5,"EUR":0.9,"GBP":0.8,"INR":90}}';

    private class ApiMock implements HttpCalloutMock {
        private Integer statusCode;
        private String body;
        private HttpRequest lastRequest;

        private ApiMock(Integer statusCode, String body) {
            this.statusCode = statusCode;
            this.body = body;
        }

        public HttpResponse respond(HttpRequest request) {
            lastRequest = request;
            if (statusCode == null) {
                throw new CalloutException('Read timed out');
            }
            HttpResponse response = new HttpResponse();
            response.setStatusCode(statusCode);
            response.setBody(body);
            return response;
        }
    }

    @IsTest
    static void returnsRatesForOtherCurrencies() {
        ApiMock mock = new ApiMock(200, GOOD_BODY);
        Test.setMock(HttpCalloutMock.class, mock);

        Test.startTest();
        ExchangeRateController.RateResult result = ExchangeRateController.getRates();
        Test.stopTest();

        String orgCurrency = UserInfo.getDefaultCurrency();
        Assert.areEqual(orgCurrency, result.baseCurrency);
        Assert.areEqual('2026-01-15', result.rateDate);
        Assert.isFalse(result.rates.isEmpty(), 'Rates should be returned');
        for (ExchangeRateController.Rate rate : result.rates) {
            Assert.areNotEqual(orgCurrency, rate.currencyCode, 'The org currency should be left out');
            Assert.isTrue(rate.value > 0);
        }
        Assert.isTrue(mock.lastRequest.getEndpoint().contains('base=' + orgCurrency));
    }

    @IsTest
    static void serverErrorShowsFriendlyMessage() {
        assertFriendlyError(new ApiMock(500, 'Internal error'));
    }

    @IsTest
    static void timeoutShowsFriendlyMessage() {
        assertFriendlyError(new ApiMock(null, null));
    }

    @IsTest
    static void invalidJsonShowsFriendlyMessage() {
        assertFriendlyError(new ApiMock(200, '<html>Maintenance</html>'));
    }

    @IsTest
    static void missingRatesShowsFriendlyMessage() {
        assertFriendlyError(new ApiMock(200, '{"date":"2026-01-15"}'));
    }

    private static void assertFriendlyError(ApiMock mock) {
        Test.setMock(HttpCalloutMock.class, mock);
        Test.startTest();
        try {
            ExchangeRateController.getRates();
            Assert.fail('An error was expected');
        } catch (AuraHandledException e) {
            Assert.areEqual(ExchangeRateController.USER_MESSAGE, e.getMessage());
        }
        Test.stopTest();
    }
}
