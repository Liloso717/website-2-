/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Advertise with Biggs — packages people can buy to put their music or brand
 * on the website. STARTER PRICES: Mike can change any number here and the
 * Book Me section updates. Set `paymentLink` to a Stripe/Shopify/Cash App
 * payment link to send buyers there; leave it empty to use the in-site
 * pay-to-@mrbiggs717o flow already used by Book Me.
 */
export interface AdPackage {
  id: string;
  name: string;
  placement: string;
  detail: string;
  priceUsd: number;
  days: number;
  paymentLink: string;
}

export const AD_PACKAGES: AdPackage[] = [
  {
    id: 'house-tv',
    name: 'House TV',
    placement: 'Advertise Here TVs in the 3D house',
    detail: 'Your music or brand on the house TVs every visitor sees, with your link.',
    priceUsd: 50,
    days: 7,
    paymentLink: 'https://cash.app/$thewclubbiggsllc/50',
  },
  {
    id: 'billboard',
    name: 'Rooftop Billboard',
    placement: 'Billboard over the 3D house',
    detail: 'Your name up top over the house and Nashville, seen from the roof and street.',
    priceUsd: 100,
    days: 7,
    paymentLink: 'https://cash.app/$thewclubbiggsllc/100',
  },
  {
    id: 'site-banner',
    name: 'Site Banner + Social',
    placement: 'Website banner and a social shoutout',
    detail: 'Banner on the site plus Biggs posts your music or brand to his people.',
    priceUsd: 150,
    days: 7,
    paymentLink: 'https://cash.app/$thewclubbiggsllc/150',
  },
  {
    id: 'takeover',
    name: 'Full Takeover',
    placement: 'House TV + billboard + banner + social',
    detail: 'Every placement at once for a full week. The whole house is yours.',
    priceUsd: 300,
    days: 7,
    paymentLink: 'https://cash.app/$thewclubbiggsllc/300',
  },
];
