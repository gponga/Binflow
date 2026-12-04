/**
 * BinFlow engine — punto de entrada.
 * Separado de CEP: solo usa Node, para poder reutilizarlo desde un panel UXP o un CLI.
 */
'use strict';

var path = require('path');
var plan = require('./plan');
var execute = require('./execute');
var report = require('./report');

/** Carpeta de LOG de un .prproj (misma regla que buildPlan). */
function logDirFor(projectPath, opts) {
    return plan.logDirFor(projectPath, opts);
}

module.exports = {
    version: require('./version'),
    buildPlan: plan.buildPlan,
    createSession: execute.createSession,
    execute: execute.execute,
    finalizeSession: execute.finalizeSession,
    latestSession: execute.latestSession,
    findInterrupted: execute.findInterrupted,
    undo: execute.undo,
    completeUndo: execute.completeUndo,
    writeReports: report.writeReports,
    logDirFor: logDirFor
};
