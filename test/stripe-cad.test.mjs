import {test} from 'node:test';
import assert from 'node:assert/strict';
import {paymentGateway} from '../viicasa-backend/src/payments.js';

test('ViiLife checkout disables adaptive FX without changing shop or property settings',async()=>{
  const captured=[];
  const stripe={checkout:{sessions:{create:async(params,options)=>{captured.push({params,options});return {id:'cs_test_fixture',url:'https://checkout.stripe.com/test'};}}}};
  const gateway=paymentGateway({paymentProvider:'stripe',siteUrl:'https://example.invalid'},{stripe});
  for(const kind of ['cleaning','order','booking']){
    await gateway.create({id:'fixture',currency:'CAD',amount_minor:19998,expires_at:new Date(Date.now()+35*60000).toISOString()},{id:'checkout-fixture',kind,customer_email:'qa@example.invalid'});
  }
  for(const {params} of captured)assert.deepEqual(params.branding_settings,{display_name:'VIIHOUSE'});
  assert.deepEqual(captured[0].params.adaptive_pricing,{enabled:false});
  assert.equal(captured[0].params.mode,'payment');
  assert.deepEqual(captured[0].params.payment_method_types,['card']);
  assert.equal(captured[0].params.line_items[0].price_data.currency,'cad');
  assert.equal(captured[0].params.line_items[0].price_data.unit_amount,19998);
  assert.equal(captured[0].options.idempotencyKey,'viicasa-fixture');
  assert.equal(captured[1].params.adaptive_pricing,undefined);
  assert.equal(captured[2].params.adaptive_pricing,undefined);
});

test('checkout retries can recover a session already created under either earlier brand payload', async () => {
  const mismatch = Object.assign(new Error('Parameters differ for this key'), {type:'StripeIdempotencyError',statusCode:400});
  const payment = {id:'retry',currency:'CAD',amount_minor:2500,expires_at:'2030-01-01T12:00:00Z'};
  const checkout = {id:'order-1',kind:'order',customer_email:'buyer@example.invalid'};

  for (const existingBrand of ['VIIHOUSE', 'VII']) {
    const attempts = [];
    const stripe = {checkout:{sessions:{create:async (params, options) => {
      attempts.push(options.idempotencyKey);
      const item = params.line_items[0].price_data;
      assert.equal(item.currency,'cad');
      assert.equal(item.unit_amount,2500);
      assert.equal(params.metadata.payment_id,'retry');
      if (params.branding_settings || !item.product_data.name.startsWith(existingBrand+' ')) throw mismatch;
      return {id:'cs_existing',url:'https://checkout.stripe.com/example'};
    }}}};
    const gateway=paymentGateway({paymentProvider:'stripe',siteUrl:'https://example.invalid'},{stripe});
    assert.equal((await gateway.create(payment,checkout)).reference,'cs_existing');
    assert.deepEqual(attempts,Array(existingBrand==='VIIHOUSE'?2:3).fill('viicasa-retry'));
  }
  let count=0;
  const outage=new Error('Stripe unavailable');
  const stripe={checkout:{sessions:{create:async()=>{count++;throw outage;}}}};
  const gateway=paymentGateway({paymentProvider:'stripe',siteUrl:'https://example.invalid'},{stripe});
  await assert.rejects(gateway.create(payment,checkout),error=>error===outage);
  assert.equal(count,1);
});
