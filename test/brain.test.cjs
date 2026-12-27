/* The brain alone (core/), with a player like the phone's: every scene of scenes.js. `node test/brain.test.cjs` · SCENE=<part of a name> runs
   one · VERBOSE=1 prints the ones that are right too */
'use strict';
const { check, report } = require('./report.cjs'), flush = setImmediate;
const W = require('./world.js')(() => new Promise(r => flush(r))), brain = require('../core/brain.js');
Date.now = W.clock.now;
report('the brain', require('./scenes.js')(W, require('./phone.js')(W, brain), check, { stream: false }));
