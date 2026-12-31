'use strict';
const pick = (room, side) => (global.__oniCfg ? global.__oniCfg(room, side) : { p: 1, du: 0, sig: .6, wk: 0 });
module.exports = { pick };
