// Don't Say It word packs. Everything in the original deck is the Default
// pack (dontsay-words.js). Each extra pack is one file in this folder; add a
// new pack by adding its file and one line here (newest last). Pack ids must
// never change, because players' "already seen" lists use them.
// Check before publishing: node scripts/check-word-packs.mjs
import desserts from './desserts.js';
import christmas from './christmas.js';
import fairyTales from './fairy-tales.js';
import oceanLife from './ocean-life.js';
import winter from './winter.js';
import space from './space.js';
import gameNight from './game-night.js';
import worldLandmarks from './world-landmarks.js';
import musicMakers from './music-makers.js';
import dinosaurDays from './dinosaur-days.js';
import wildWest from './wild-west.js';
import kitchenTools from './kitchen-tools.js';
import creepyCrawlies from './creepy-crawlies.js';
import sportsDay from './sports-day.js';
import featheredFriends from './feathered-friends.js';

export const PACKS = [
  desserts,
  christmas,
  fairyTales,
  oceanLife,
  winter,
  space,
  gameNight,
  worldLandmarks,
  musicMakers,
  dinosaurDays,
  wildWest,
  kitchenTools,
  creepyCrawlies,
  sportsDay,
  featheredFriends,
];
