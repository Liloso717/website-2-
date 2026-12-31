/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** Everything on the hydration bar's menu, which is everything there is to do in the house. */
export type HouseMenuId =
  | 'smooth' | 'sofa' | 'ledge' | 'billboard'
  | 'bookme' | 'calendar' | 'map' | 'globe' | 'closet' | 'museum' | 'library' | 'bio' | 'pc'
  | 'shop' | 'logistics' | 'lookbook' | 'radio' | 'ipod' | 'cave' | 'dive' | 'donut' | 'gym' | 'pool'
  | 'river' | 'runway' | 'daybed' | 'fire' | 'field'
  | 'newsletter' | 'bitcoin' | 'garage' | 'clock';

export interface HouseMenuSection {
  title: string;
  items: { id: HouseMenuId; name: string; note: string }[];
}

export const BAR_NAME = 'TheWclubbiggs Hydration Bar';

export const HOUSE_MENU: HouseMenuSection[] = [
  {
    title: 'On the roof',
    items: [
      { id: 'smooth', name: 'Some Smooth', note: 'On tap, bottled and in the fridge' },
      { id: 'sofa', name: 'Rooftop sofa', note: 'Sit by the fire, over the river' },
      { id: 'billboard', name: 'Billboard', note: 'Put your brand up here' },
    ],
  },
  {
    title: 'Second floor',
    items: [
      { id: 'bookme', name: 'Book Me', note: 'Shows, collabs and sponsors' },
      { id: 'calendar', name: 'Live calendar', note: 'Open dates on his wall' },
      { id: 'map', name: 'Tour map', note: 'Ask for your city' },
      { id: 'globe', name: 'Tour globe', note: 'Spin it to a city and book it' },
      { id: 'closet', name: 'Walk-in closet', note: 'Play dress up' },
      { id: 'museum', name: 'Museum', note: 'Photos and videos' },
      { id: 'library', name: 'Library', note: 'Courses by Biggs' },
      { id: 'bio', name: 'Artist bio', note: 'Who Biggs is' },
      { id: 'pc', name: 'Studio PC', note: 'W Club on the big monitor' },
    ],
  },
  {
    title: 'First floor',
    items: [
      { id: 'shop', name: 'Showroom', note: 'Official merch on the rack' },
      { id: 'logistics', name: 'Logistics', note: 'Printful Shopify merch racks, packing & delivery' },
      { id: 'lookbook', name: 'Lookbook', note: 'Flip through the magazine' },
      { id: 'clock', name: 'Shop clock', note: 'Nashville time and live site visits' },
      { id: 'radio', name: 'Radio', note: 'AM/FM, his songs' },
      { id: 'ipod', name: 'iPod', note: 'In his hand, wheel and all' },
      { id: 'cave', name: 'Man cave', note: 'VIP lounge · Iron Meridian' },
      { id: 'dive', name: 'Giant cereal bowl', note: 'Off the high dive' },
      { id: 'garage', name: 'Garage', note: 'Maybach & supercar, chauffeur on call' },
      { id: 'donut', name: 'Giant donut', note: 'Take a selfie' },
      { id: 'gym', name: 'Gym', note: 'Run on the treadmill' },
      { id: 'pool', name: 'Indoor pool', note: 'Float a while' },
    ],
  },
  {
    title: 'Out back',
    items: [
      { id: 'river', name: 'Lazy river', note: 'Float all the way round the field' },
      { id: 'runway', name: 'Runway', note: 'Walk the show' },
      { id: 'daybed', name: 'Big screen', note: 'Watch from the daybed' },
      { id: 'fire', name: 'Fire pit', note: 'Sit by the fire' },
      { id: 'field', name: 'Star Struck', note: 'Play on the field' },
    ],
  },
  {
    title: 'Out front',
    items: [
      { id: 'newsletter', name: 'Mailbox', note: 'Get the newsletter' },
      { id: 'bitcoin', name: 'Bitcoin board', note: 'Live price and tips' },
    ],
  },
];
