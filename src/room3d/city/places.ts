/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

type Point = [right: number, up: number, out: number];

/** Somewhere to look at through the telescope on the roof */
export interface CityPlace {
  id: string;
  name: string;
  /** A line about it */
  note: string;
  /** Where it's seen from and what's in the middle, from the front of the house and up from the street */
  from: Point;
  to: Point;
  /** How wide the view is, on a screen that's wider than it's tall */
  lens: number;
}

/** Nearest the house first, more or less */
export const CITY_PLACES: CityPlace[] = [
  { id: 'downtown', name: 'Downtown', note: 'Your view across the river, from over the roof.', from: [4, 118, -40], to: [8, 58, 330], lens: 50 },
  { id: 'broadway', name: 'Lower Broadway', note: 'Honky-tonks down both sides, from First up to Fifth.', from: [-6, 44, 196], to: [-6, 9, 350], lens: 48 },
  { id: 'songteller', name: 'Dolly Parton SongTeller Hotel', note: '211 Commerce St, a block off Broadway — Dolly’s Life of Many Colors Museum inside, Jolene’s on the roof. Opened fall 2026.', from: [148, 46, 428], to: [50, 20, 342], lens: 52 },
  { id: 'printers-alley', name: "Printer's Alley", note: 'Neon arches, historic brick blues clubs, and late-night music between Church and Union.', from: [110, 24, 331], to: [189, 8, 331], lens: 54 },
  { id: 'fifth', name: '5th & Broadway', note: 'The big screens, the Ryman and the arena, all on one corner.', from: [-8, 46, 466], to: [26, 21, 540], lens: 60 },
  { id: 'courthouse', name: 'Metro Courthouse', note: 'Limestone and columns on Public Square, by the river.', from: [116, 38, 138], to: [188, 17, 252], lens: 52 },
  { id: 'batman', name: 'Batman Building', note: '617 feet to the tips of its ears.', from: [-28, 92, 150], to: [33, 98, 409], lens: 46 },
  { id: 'arena', name: 'Bridgestone Arena', note: 'Under the mast at the top of Broadway.', from: [18, 58, 452], to: [-84, 24, 594], lens: 52 },
  { id: 'nashville-yards', name: 'Nashville Yards', note: 'Amazon towers, Grand Hyatt and The Pinnacle over the plaza, west edge of downtown by the rail gulch.', from: [-30, 66, 452], to: [-205, 32, 545], lens: 54 },
  { id: 'the-gulch', name: 'The Gulch', note: 'Glass towers, restaurants and bars round 12th Ave S and Demonbreun, the WhatLiftsYou wings mural on 11th, tracks through the middle.', from: [60, 72, 640], to: [-110, 26, 838], lens: 56 },
  { id: 'centennial-park', name: 'Centennial Park', note: 'The Parthenon, full scale, with Lake Watauga in front of it. West End Ave at 25th Ave S.', from: [-290, 62, 502], to: [-468, 13, 502], lens: 52 },
  { id: 'church', name: 'Church Street', note: 'The downtown YMCA, with the new towers up behind it.', from: [302, 60, 212], to: [267, 38, 331], lens: 54 },
  { id: 'library', name: 'Downtown library', note: 'The main one, at 615 Church Street.', from: [381, 36, 318], to: [267, 13, 409], lens: 52 },
  { id: 'amphitheater', name: 'Ascend Amphitheater', note: 'Shows by the river, with the lawn out in front of the stage.', from: [-256, 34, 304], to: [-158, 9, 226], lens: 54 },
  { id: 'bridge', name: 'Walking bridge', note: 'Over the Cumberland to the bottom of Broadway.', from: [92, 46, 64], to: [-14, 12, 158], lens: 50 },
  { id: 'music-city-loop', name: 'Music City Loop', note: "The big hole at Lot 16 on Rosa L. Parks. Cars can't go in yet.", from: [420, 90, 760], to: [579, 8, 721], lens: 50 },
  { id: 'interstate-loop', name: 'Interstate loop', note: 'I-40, I-65 and I-24 braided round downtown, over the Silliman Evans crossing. Take an exit and join it.', from: [560, 88, 10], to: [306, 15, 214], lens: 56 },
  { id: 'bus-station', name: 'Elizabeth Duff Transit Center', note: 'WeGo Central, where every bus in Nashville comes home.', from: [60, 70, 300], to: [189, 10, 415], lens: 50 },
  { id: 'wego-star', name: 'Riverfront Station', note: 'The WeGo Star train, running the river line.', from: [-80, 60, 140], to: [33, 8, 274], lens: 50 },
  { id: 'old-stadium', name: "Titans' old stadium", note: 'Home since 1999. It comes down once the new one opens.', from: [146, 96, 40], to: [322, 6, -28], lens: 56 },
  { id: 'new-stadium', name: "Titans' new stadium", note: '60,000 seats under a see-through roof, opening in 2027.', from: [60, 120, -60], to: [306, 28, -304], lens: 56 },
  { id: 'east-bank', name: 'New East Bank', note: 'The new performing arts center and the 37-story hotel, the way they’ll look finished.', from: [10, 72, 190], to: [111, 24, -59], lens: 54 },
  { id: 'campus', name: 'Oracle campus', note: 'The $4.5 billion headquarters, the way it’ll look finished. First buildings are due in 2030.', from: [930, 118, 250], to: [700, 4, 316], lens: 54 },
  { id: 'sounds', name: 'First Horizon Park', note: "Home of the Nashville Sounds. Yes, the scoreboard really is a guitar.", from: [462, 66, 468], to: [462, 15, 692], lens: 54 },
  { id: 'capitol', name: 'State Capitol', note: 'Up on its hill, over the rest of downtown.', from: [812, 78, 648], to: [696, 40, 604], lens: 52 },
  { id: 'bicentennial-mall', name: 'Bicentennial Mall', note: 'The long green mall north from the Capitol steps, columns and all.', from: [700, 30, 952], to: [700, 22, 724], lens: 54 },
  { id: 'jefferson', name: 'Jefferson Street', note: 'Over the bridge and up through North Nashville.', from: [1008, 52, 812], to: [1008, 6, 980], lens: 54 },
  { id: 'fisk', name: 'Fisk University', note: 'Jubilee Hall, with its spire on the corner.', from: [1000, 44, 988], to: [1080, 17, 1082], lens: 50 },
  { id: 'locker-room', name: 'The Locker Room', note: 'Sports bar & lounge at 2203 Buchanan St in North Nashville — DJs, weekend nights and free parking out front.', from: [1176, 36, 1106], to: [1291, 8, 1194], lens: 52 },
  { id: 'tennessee-state', name: 'Tennessee State', note: 'At the end of Jefferson Street, with the torch over it.', from: [1010, 56, 1300], to: [1004, 11, 1418], lens: 58 },
  { id: 'war-memorial', name: 'War Memorial', note: 'Tennessee War Memorial at 301 6th Ave N on Legislative Plaza, below the Capitol — Doric columns and the Victory statue.', from: [500, 52, 462], to: [579, 14, 565], lens: 52 },
  { id: 'symphony', name: 'Schermerhorn Symphony Center', note: '1 Symphony Place, south of Broadway — the neoclassical hall with the columned entrance.', from: [36, 46, 322], to: [-78, 14, 409], lens: 52 },
  { id: 'music-city-center', name: 'Music City Center', note: 'The big convention center at 201 Rep. John Lewis Way S, green sweeping roof south of Broadway.', from: [-52, 62, 462], to: [-201, 16, 600], lens: 56 },
  { id: 'municipal-auditorium', name: 'Municipal Auditorium', note: 'The round 1962 arena at 417 4th Ave N, bowl roof and marquee.', from: [244, 50, 298], to: [345, 14, 409], lens: 52 },
  { id: 'farmers-market', name: "Nashville Farmers' Market", note: '900 Rosa L. Parks Blvd, market sheds and stalls across from Bicentennial Mall.', from: [496, 46, 696], to: [579, 10, 799], lens: 54 },
  { id: 'bna', name: 'BNA Airport', note: 'The terminal and its runways, out Murfreesboro Pike.', from: [760, 90, -40], to: [992, 14, -255], lens: 56 },
];
