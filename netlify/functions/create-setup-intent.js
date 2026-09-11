// Netlify Function: create-setup-intent
// Creates a Stripe Customer (if needed) and a SetupIntent so the
// booking page can securely save a card on file with NO charge at
// booking time. The card number itself never touches this function —
// Stripe.js on the client handles that directly with Stripe's servers.
//
// REQUIRES an environment variable set in the Netlify dashboard:
//   STRIPE_SECRET_KEY = sk_test_...  (test mode key while building/testing)
// Never put the secret key directly in this file or anywhere in the
// site's code — Netlify injects it at runtime from the env var.

const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  try {
    const body = JSON.parse(event.body || '{}');
    const { firstName, lastName, email, phone } = body;

    if (!firstName || !lastName || !phone) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'Missing required customer details.' })
      };
    }

    // Create the Customer record first so the saved card is attached
    // to a named, searchable customer in the Stripe dashboard — not
    // a bare card floating with no context.
    const customer = await stripe.customers.create({
      name: `${firstName} ${lastName}`,
      email: email || undefined,
      phone: phone
    });

    // usage: 'off_session' — this card will be charged later by you
    // (via your VA in the Stripe dashboard), without the customer
    // present or re-entering anything.
    const setupIntent = await stripe.setupIntents.create({
      customer: customer.id,
      usage: 'off_session',
      automatic_payment_methods: { enabled: true }
    });

    return {
      statusCode: 200,
      body: JSON.stringify({
        clientSecret: setupIntent.client_secret,
        customerId: customer.id
      })
    };
  } catch (err) {
    console.error('create-setup-intent error:', err);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: 'Something went wrong saving your card. Please try again.' })
    };
  }
};
