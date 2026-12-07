// An accepted request can be retried after a release with the same payment key.
// Stripe requires its original parameters to return the session it already created.
const mismatchedParameters = error => error?.type === 'StripeIdempotencyError' && error.statusCode === 400;

export async function createHostedSession(stripe, params, options, previousParams) {
  try {
    return await stripe.checkout.sessions.create({
      ...params, branding_settings: { display_name: 'VIIHOUSE' },
    }, options);
  } catch (error) {
    if (!mismatchedParameters(error)) throw error;
  }

  try {
    return await stripe.checkout.sessions.create(params, options);
  } catch (error) {
    if (!previousParams || !mismatchedParameters(error)) throw error;
    return stripe.checkout.sessions.create(previousParams(), options);
  }
}
