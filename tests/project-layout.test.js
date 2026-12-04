/**
 * v2.6.0: la carpeta de trabajo queda con _Final + Proyecto. Dentro de Proyecto/: el .prproj, LOG/ y _Assets/<categorías>.
 * Cubre: estructura nueva (.prproj dentro y fuera de Proyecto/), estructuras antiguas (v2.5.0 y v2.6.0 con «01 Assets»),
 * archivos que Premiere crea junto al proyecto, proxies que viajan con su original y LUTs.
 * Solo carpetas temporales sintéticas. Uso: node tests/project-layout.test.js [carpeta-temporal]
 */
'use strict';

var assert = require('assert');
var fs = require('fs');
var os = require('os');
var path = require('path');
var zlib = require('zlib');
var engine = require('../plugin/com.binflow.organizer/engine');
var fsu = require('../plugin/com.binflow.organizer/engine/fsutil');
var report = require('../plugin/com.binflow.organizer/engine/report');

var CATS = { '_Secuencias': [], 'Videos': ['mp4', 'mov'], 'Images': ['png', 'jpg'], 'Docs': ['pdf'], 'Z_Others': ['txt'] };
var base = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'binflow-layout-'));
var passed = 0, n = 0;

function write(file, content) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, content === undefined ? 'x' + file : content); }
function dir(name) { var d = path.join(base, name); fs.mkdirSync(d, { recursive: true }); return d; }
function snap(folder, prproj, items, extra) { return Object.assign({ projectPath: prproj, projectFolder: folder, assetsFolderName: '_Assets', categories: CATS, items: items }, extra || {}); }
function media(id, file, proxy) { return { nodeId: id, name: path.basename(file), kind: 'media', mediaPath: file, binPath: [], proxyPath: proxy || '' }; }
function top(P) { return fs.readdirSync(P).sort(); }
function read(f) { return fs.readFileSync(f, 'utf8'); }
function xml(refs, extra) { return zlib.gzipSync(Buffer.from('<Project>' + refs.map(function (r) { return '<ActualMediaFilePath>' + r + '</ActualMediaFilePath>'; }).join('') + (extra || '') + '</Project>')); }
async function run(plan, signal) { var r = await engine.execute(plan, null, null, signal); engine.finalizeSession(r.sessionDir); return r; }
async function undo(plan) { var u = await engine.undo(engine.logDirFor(plan.projectPath), plan.projectPath); engine.completeUndo(u.sessionDir, { ok: true }); return u; }
async function test(name, fn) {
    n++;
    try { await fn(); passed++; console.log('  ✓ ' + name); }
    catch (e) { console.log('  ✗ ' + name + '\n    ' + (e.stack || e).split('\n').slice(0, 5).join('\n    ')); process.exitCode = 1; }
}

/** .prproj SUELTO en la raíz (aún sin «Guardar como» dentro de Proyecto/). */
function loose(name) {
    var P = dir(name); write(path.join(P, 'E.prproj'), 'P');
    write(path.join(P, 'Rodaje', 'clip.mp4'), 'v'); write(path.join(P, 'Rodaje', 'logo.png'), 'i'); write(path.join(P, 'notas.txt'), 'n');
    return P;
}
/** .prproj DENTRO de Proyecto/ (estructura final): raíz = _Final + Proyecto. */
function inside(name) {
    var P = dir(name); write(path.join(P, 'Proyecto', 'E.prproj'), 'P');
    write(path.join(P, 'Rodaje', 'clip.mp4'), 'v'); write(path.join(P, 'Rodaje', 'logo.png'), 'i'); write(path.join(P, 'notas.txt'), 'n');
    write(path.join(P, '_Final', 'entrega.mp4'), 'final');
    return P;
}
function itemsOf(P) { return [media('v1', path.join(P, 'Rodaje', 'clip.mp4')), media('i1', path.join(P, 'Rodaje', 'logo.png'))]; }

(async function main() {
    console.log('BinFlow v2.6.0 estructura Proyecto/_Assets — pruebas en ' + base);

    // ------------------------------------------------------------------ estructura nueva
    await test('.prproj suelto: assets en Proyecto/_Assets y LOG en Proyecto/LOG; el .prproj no se mueve y se avisa del «Guardar como»', async function () {
        var P = loose('n1');
        var plan = await engine.buildPlan(snap(P, path.join(P, 'E.prproj'), itemsOf(P)));
        assert.strictEqual(plan.layout, 'new');
        assert.strictEqual(plan.assetsDir, path.join(P, 'Proyecto', '_Assets'));
        assert.strictEqual(plan.logDir, path.join(P, 'Proyecto', 'LOG', 'E'));
        assert.ok(plan.warnings.some(function (w) { return /no está dentro de «Proyecto»/.test(w); }));
        assert.ok(plan.ops.length && plan.ops.every(function (o) { return o.dest.indexOf(path.join(P, 'Proyecto', '_Assets') + path.sep) === 0; }));
        assert.deepStrictEqual(top(P), ['E.prproj', 'Rodaje', 'notas.txt'], 'el análisis no toca el disco');
        var r = await run(plan);
        await report.writeReports(plan, r);
        assert.deepStrictEqual(r.errors, []);
        assert.ok(fs.existsSync(path.join(P, 'Proyecto', '_Assets', 'Videos', 'clip.mp4')));
        assert.ok(fs.existsSync(path.join(P, 'Proyecto', '_Assets', '_No usados', 'Z_Others', 'notas.txt')));
        assert.ok(fs.readdirSync(path.join(P, 'Proyecto', 'LOG', 'E')).some(function (f) { return /^BinFlow_LOG_.*\.html$/.test(f); }), 'informe en Proyecto/LOG');
        assert.deepStrictEqual(top(P), ['E.prproj', 'Proyecto'], 'la raíz queda con el .prproj suelto y Proyecto');
        assert.ok(!fs.existsSync(path.join(P, '01 Assets')) && !fs.existsSync(path.join(P, 'LOG')));
    });

    await test('.prproj dentro de Proyecto/: se organiza desde la carpeta superior y la raíz queda con _Final + Proyecto', async function () {
        var P = inside('i1');
        var before = read(path.join(P, 'Proyecto', 'E.prproj'));
        var plan = await engine.buildPlan(snap(path.join(P, 'Proyecto'), path.join(P, 'Proyecto', 'E.prproj'), itemsOf(P)));
        assert.strictEqual(plan.projectFolder, P, 'carpeta de trabajo = la superior');
        assert.strictEqual(plan.prprojInProyecto, true);
        assert.strictEqual(plan.assetsDir, path.join(P, 'Proyecto', '_Assets'));
        assert.strictEqual(plan.logDir, path.join(P, 'Proyecto', 'LOG', 'E'), 'LOG junto al .prproj');
        assert.ok(plan.warnings.some(function (w) { return /carpeta superior/.test(w); }));
        assert.ok(plan.confirmations.some(function (c) { return /Rodaje/.test(c); }), 'avisa de lo que hay además de _Final y Proyecto');
        assert.ok(!plan.warnings.some(function (w) { return /no está dentro de «Proyecto»/.test(w); }));
        var r = await run(plan);
        await report.writeReports(plan, r);
        assert.deepStrictEqual(r.errors, []);
        assert.deepStrictEqual(top(P), ['Proyecto', '_Final'], 'raíz = _Final + Proyecto');
        assert.deepStrictEqual(top(path.join(P, 'Proyecto')), ['E.prproj', 'LOG', '_Assets'], 'Proyecto = .prproj + LOG + _Assets');
        assert.strictEqual(read(path.join(P, 'Proyecto', 'E.prproj')), before, 'el .prproj no se toca');
        assert.strictEqual(read(path.join(P, '_Final', 'entrega.mp4')), 'final', '_Final intacta');
        assert.ok(fs.existsSync(path.join(P, 'Proyecto', '_Assets', 'Images', 'logo.png')));
        assert.ok(fs.existsSync(path.join(P, 'Proyecto', '_Assets', '_No usados', 'Z_Others', 'notas.txt')));
        assert.strictEqual(engine.logDirFor(plan.projectPath), plan.logDir);
    });

    await test('.prproj dentro de Proyecto/ y carpeta superior elegida a mano: mismo resultado', async function () {
        var P = inside('i2');
        var plan = await engine.buildPlan(snap(P, path.join(P, 'Proyecto', 'E.prproj'), itemsOf(P)));
        assert.strictEqual(plan.projectFolder, P);
        assert.strictEqual(plan.assetsDir, path.join(P, 'Proyecto', '_Assets'));
        assert.ok(!plan.warnings.some(function (w) { return /carpeta superior/.test(w); }), 'ya era la superior: sin aviso de salto');
    });

    await test('_Final: no se analiza, no se mueve y BinFlow no la crea si no existe', async function () {
        var P = inside('f1');
        var plan = await engine.buildPlan(snap(P, path.join(P, 'Proyecto', 'E.prproj'), itemsOf(P).concat([media('f', path.join(P, '_Final', 'entrega.mp4'))])));
        assert.ok(plan.ops.every(function (o) { return o.source.indexOf(path.join(P, '_Final')) !== 0 && o.dest.indexOf(path.join(P, '_Final')) !== 0; }));
        assert.ok(!(plan.unused || []).some(function (u) { return u.name === 'entrega.mp4'; }));
        await run(plan);
        assert.strictEqual(read(path.join(P, '_Final', 'entrega.mp4')), 'final');
        var P2 = loose('f2');
        await run(await engine.buildPlan(snap(P2, path.join(P2, 'E.prproj'), itemsOf(P2))));
        assert.ok(!fs.existsSync(path.join(P2, '_Final')), 'BinFlow no crea _Final');
    });

    await test('Deshacer (.prproj dentro de Proyecto/): todo vuelve a su sitio y el LOG se conserva', async function () {
        var P = inside('u1');
        var plan = await engine.buildPlan(snap(P, path.join(P, 'Proyecto', 'E.prproj'), itemsOf(P)));
        await run(plan);
        var u = await undo(plan);
        assert.deepStrictEqual(u.failed, []);
        assert.strictEqual(read(path.join(P, 'Rodaje', 'clip.mp4')), 'v');
        assert.ok(fs.existsSync(path.join(P, 'notas.txt')) && fs.existsSync(path.join(P, 'Rodaje', 'logo.png')));
        assert.ok(!fs.existsSync(path.join(P, 'Proyecto', '_Assets')), '_Assets desaparece al quedar vacía');
        assert.ok(fs.existsSync(path.join(P, 'Proyecto', 'LOG', 'E', 'sessions')));
        assert.deepStrictEqual(top(path.join(P, 'Proyecto')), ['E.prproj', 'LOG']);
    });

    await test('Cancelar (estructura nueva): lo no hecho queda en su sitio y se puede deshacer', async function () {
        var P = dir('c1'); write(path.join(P, 'Proyecto', 'E.prproj'), 'P');
        ['a', 'b', 'c'].forEach(function (x) { write(path.join(P, 'src', x + '.mp4'), x); });
        var plan = await engine.buildPlan(snap(P, path.join(P, 'Proyecto', 'E.prproj'), ['a', 'b', 'c'].map(function (x) { return media(x, path.join(P, 'src', x + '.mp4')); })));
        var signal = { cancelled: false };
        var r = await engine.execute(plan, function (cur) { if (cur === 2) signal.cancelled = true; }, null, signal);
        assert.ok(r.cancelled);
        engine.finalizeSession(r.sessionDir);
        var u = await undo(plan);
        assert.deepStrictEqual(u.failed, []);
        assert.strictEqual(fs.readdirSync(path.join(P, 'src')).length, 3);
    });

    await test('Recuperar: una organización interrumpida en Proyecto/LOG bloquea y se puede recuperar', async function () {
        var P = inside('r1');
        var plan = await engine.buildPlan(snap(P, path.join(P, 'Proyecto', 'E.prproj'), itemsOf(P)));
        var sdir = path.join(plan.logDir, 'sessions', '2026-01-01T00-00-00-000Z-aaaaaa');
        write(path.join(sdir, 'session.json'), JSON.stringify({ id: 'x', seq: 1, status: 'running', pid: 1, createdAt: '2026-01-01T00:00:00.000Z', projectPath: plan.projectPath, projectFolder: P, assetsDir: plan.assetsDir }));
        write(path.join(sdir, 'journal.jsonl'), '');
        var again = await engine.buildPlan(snap(P, path.join(P, 'Proyecto', 'E.prproj'), itemsOf(P)));
        assert.ok(again.blocked && again.blockCode === 'interrupted', again.blockCode);
        assert.strictEqual(engine.findInterrupted(engine.logDirFor(again.projectPath), again.projectPath).length, 1);
        var u = await engine.undo(engine.logDirFor(again.projectPath), again.projectPath);
        assert.deepStrictEqual(u.failed, []);
    });

    await test('colisión: un archivo con el mismo nombre en destino no se pisa', async function () {
        var P = inside('k1'); write(path.join(P, 'Proyecto', '_Assets', 'Videos', 'clip.mp4'), 'OTRO');
        var plan = await engine.buildPlan(snap(P, path.join(P, 'Proyecto', 'E.prproj'), itemsOf(P)));
        var r = await run(plan);
        assert.deepStrictEqual(r.errors, []);
        assert.strictEqual(read(path.join(P, 'Proyecto', '_Assets', 'Videos', 'clip.mp4')), 'OTRO');
        assert.strictEqual(fs.readdirSync(path.join(P, 'Proyecto', '_Assets', 'Videos')).length, 2, 'el segundo va con sufijo');
    });

    await test('Deshacer rechaza una sesión cuyo assetsDir no cuelga de la carpeta ni de Proyecto/', async function () {
        var P = inside('s1');
        var plan = await engine.buildPlan(snap(P, path.join(P, 'Proyecto', 'E.prproj'), itemsOf(P)));
        var r = await run(plan);
        var f = path.join(r.sessionDir, 'session.json'), meta = JSON.parse(read(f));
        meta.assetsDir = path.join(P, 'Otra', '_Assets'); fs.writeFileSync(f, JSON.stringify(meta));
        await assert.rejects(function () { return engine.undo(plan.logDir, plan.projectPath); }, /no corresponde a este proyecto/);
        assert.ok(fs.existsSync(path.join(P, 'Proyecto', '_Assets', 'Videos', 'clip.mp4')), 'no se toca nada');
    });

    await test('«organizar desde la carpeta superior» con el .prproj en otra subcarpeta: no se crea Proyecto/ suelto junto al .prproj', async function () {
        var G = dir('p1'), sub = path.join(G, 'Premiere'); write(path.join(sub, 'E.prproj'), 'P'); write(path.join(G, 'Media', 'clip.mp4'), 'v');
        var plan = await engine.buildPlan(snap(G, path.join(sub, 'E.prproj'), [media('v1', path.join(G, 'Media', 'clip.mp4'))]));
        assert.strictEqual(plan.assetsDir, path.join(G, 'Proyecto', '_Assets'));
        assert.strictEqual(plan.logDir, path.join(sub, 'LOG', 'E'));
        await run(plan);
        assert.ok(!fs.existsSync(path.join(sub, 'Proyecto')));
        var u = await undo(plan);
        assert.deepStrictEqual(u.failed, []);
        assert.ok(fs.existsSync(path.join(G, 'Media', 'clip.mp4')));
    });

    // ------------------------------------------------------------------ estructuras antiguas
    await test('v2.5.0 («01 Assets» en la raíz, sin Proyecto/): se respeta, no se migra, Deshacer funciona', async function () {
        var P = loose('o1'); write(path.join(P, '01 Assets', 'Videos', 'ya.mp4'), 'ya');
        var plan = await engine.buildPlan(snap(P, path.join(P, 'E.prproj'), itemsOf(P)));
        assert.strictEqual(plan.layout, 'legacy');
        assert.strictEqual(plan.assetsDir, path.join(P, '01 Assets'));
        assert.strictEqual(plan.logDir, path.join(P, 'LOG', 'E'));
        assert.ok(plan.warnings.some(function (w) { return /estructura antigua/.test(w); }));
        var r = await run(plan);
        assert.deepStrictEqual(r.errors, []);
        assert.ok(fs.existsSync(path.join(P, '01 Assets', 'Videos', 'clip.mp4')));
        assert.strictEqual(read(path.join(P, '01 Assets', 'Videos', 'ya.mp4')), 'ya');
        assert.ok(!fs.existsSync(path.join(P, 'Proyecto')) && !fs.existsSync(path.join(P, '_Assets')), 'no se crea la estructura nueva');
        assert.strictEqual(engine.logDirFor(plan.projectPath), plan.logDir, 'logDirFor encuentra el LOG antiguo');
        var u = await undo(plan);
        assert.deepStrictEqual(u.failed, []);
        assert.ok(fs.existsSync(path.join(P, 'Rodaje', 'clip.mp4')));
        assert.strictEqual(read(path.join(P, '01 Assets', 'Videos', 'ya.mp4')), 'ya', 'lo que ya estaba organizado no se toca');
    });

    await test('v2.5.0 con nombre de assets propio («Media» en la raíz): también se respeta', async function () {
        var P = loose('o3'); write(path.join(P, 'Media', 'Videos', 'ya.mp4'), 'ya');
        var plan = await engine.buildPlan(snap(P, path.join(P, 'E.prproj'), itemsOf(P), { assetsFolderName: 'Media' }));
        assert.strictEqual(plan.layout, 'legacy');
        assert.strictEqual(plan.assetsDir, path.join(P, 'Media'));
    });

    await test('v2.6.0 anterior («Proyecto/01 Assets»): se respeta y no se crea _Assets', async function () {
        var P = loose('o2'); write(path.join(P, 'Proyecto', '01 Assets', 'Videos', 'ya.mp4'), 'ya');
        var plan = await engine.buildPlan(snap(P, path.join(P, 'E.prproj'), itemsOf(P)));
        assert.strictEqual(plan.layout, 'previous');
        assert.strictEqual(plan.assetsDir, path.join(P, 'Proyecto', '01 Assets'));
        var r = await run(plan);
        assert.deepStrictEqual(r.errors, []);
        assert.ok(fs.existsSync(path.join(P, 'Proyecto', '01 Assets', 'Videos', 'clip.mp4')));
        assert.ok(!fs.existsSync(path.join(P, 'Proyecto', '_Assets')));
        var u = await undo(plan);
        assert.deepStrictEqual(u.failed, []);
        assert.ok(fs.existsSync(path.join(P, 'Rodaje', 'clip.mp4')));
    });

    await test('v2.5.0 con el .prproj ya en una carpeta «Proyecto» y su sesión antigua: Deshacer la encuentra y la valida', async function () {
        var P = dir('o4'); write(path.join(P, 'Proyecto', 'E.prproj'), 'P'); write(path.join(P, 'Proyecto', '01 Assets', 'Videos', 'ya.mp4'), 'ya');
        write(path.join(P, 'Proyecto', 'Rodaje', 'clip.mp4'), 'v');
        var plan = await engine.buildPlan(snap(path.join(P, 'Proyecto'), path.join(P, 'Proyecto', 'E.prproj'), [media('v1', path.join(P, 'Proyecto', 'Rodaje', 'clip.mp4'))]));
        assert.strictEqual(plan.layout, 'previous');
        var r = await run(plan);
        // Como las sesiones de v2.5.0: la carpeta de trabajo era la propia «Proyecto».
        var f = path.join(r.sessionDir, 'session.json'), meta = JSON.parse(read(f));
        meta.projectFolder = path.join(P, 'Proyecto'); fs.writeFileSync(f, JSON.stringify(meta));
        var u = await undo(plan);
        assert.deepStrictEqual(u.failed, []);
        assert.ok(fs.existsSync(path.join(P, 'Proyecto', 'Rodaje', 'clip.mp4')));
    });

    await test('si ya existe Proyecto/ (aunque haya «01 Assets» en la raíz) es estructura nueva y lo de la raíz no se mueve', async function () {
        var P = loose('o5'); write(path.join(P, '01 Assets', 'Videos', 'ya.mp4'), 'ya'); fs.mkdirSync(path.join(P, 'Proyecto'));
        var plan = await engine.buildPlan(snap(P, path.join(P, 'E.prproj'), itemsOf(P)));
        assert.strictEqual(plan.layout, 'new');
        assert.strictEqual(plan.assetsDir, path.join(P, 'Proyecto', '_Assets'));
    });

    // ------------------------------------------------------------------ archivos que Premiere ata al .prproj
    var PREMIERE_FILES = [
        'Adobe Premiere Pro Auto-Save/E-2026-11-30_10-00-00.prproj', 'Adobe Premiere Pro Audio Previews/E.PRV/a.cfa', 'Adobe Premiere Pro Video Previews/E.PRV/v.ims',
        'Adobe Premiere Pro Captured Audio/cap.wav', 'Adobe Premiere Pro Captured Video/cap.mov', 'Adobe Premiere Pro Preview Files/p.mov',
        'Adobe Premiere Pro Variante Nueva/x.txt', 'Media Cache Files/mc.mcdb', 'Auto-Save/z.prproj',
        'E.prproj.bak', 'E-2026-11-30_10-20-30.prproj', 'E.prlock', 'E.lock', 'Rodaje/clip.mp4.pek', 'Rodaje/clip.cfa', 'Rodaje/clip.ims'
    ];
    async function premiereTest(where) {
        {
            await test('Premiere: carpetas y archivos del proyecto (Auto-Save, Previews, Captured, .pek/.cfa/.ims, .bak, autosaves, bloqueos) se quedan donde están — .prproj ' + where + ' de Proyecto/', async function () {
                var P = where === 'dentro' ? inside('pm-' + where) : loose('pm-' + where);
                var D = where === 'dentro' ? path.join(P, 'Proyecto') : P;
                PREMIERE_FILES.forEach(function (rel) { write(path.join(D, rel), 'premiere:' + rel); });
                // Un medio que Premiere capturó: el proyecto lo usa, pero no se toca.
                var captured = path.join(D, 'Adobe Premiere Pro Captured Video', 'cap.mov');
                var plan = await engine.buildPlan(snap(where === 'dentro' ? D : P, path.join(D, 'E.prproj'), itemsOf(P).concat([media('cap', captured)])));
                assert.ok(!plan.blocked, plan.blockReason);
                var touched = function (p) { return PREMIERE_FILES.some(function (rel) { return fsu.key(path.join(D, rel)) === fsu.key(p); }); };
                assert.ok(plan.ops.every(function (o) { return !touched(o.source) && !touched(o.dest); }), 'ninguna operación los toca');
                assert.ok((plan.unused || []).every(function (u) { return !touched(u.source) && !touched(u.dest); }), 'no cuentan como «no usados»');
                assert.deepStrictEqual(plan.otherProjects, [], 'los autosaves y .bak no son «otras versiones»');
                assert.ok(plan.ops.every(function (o) { return o.type !== 'copy'; }), 'ni se copian');
                var r = await run(plan);
                assert.deepStrictEqual(r.errors, []);
                PREMIERE_FILES.forEach(function (rel) { assert.strictEqual(read(path.join(D, rel)), 'premiere:' + rel, 'intacto: ' + rel); });
                var u = await undo(plan);
                assert.deepStrictEqual(u.failed, []);
                PREMIERE_FILES.forEach(function (rel) { assert.strictEqual(read(path.join(D, rel)), 'premiere:' + rel, 'tras Deshacer sigue intacto: ' + rel); });
            });
        }
    }
    await premiereTest('dentro');
    await premiereTest('fuera');

    // ------------------------------------------------------------------ proxies
    function proxyFixture(name) {
        var P = inside(name);
        write(path.join(P, 'Rodaje', 'a.mp4'), 'orig'); write(path.join(P, 'Proxies', 'a_Proxy.mov'), 'prox');
        return P;
    }
    function proxySnap(P, proxy, extra) {
        var original = path.join(P, 'Rodaje', 'a.mp4');
        return snap(path.join(P, 'Proyecto'), path.join(P, 'Proyecto', 'E.prproj'), [media('v1', original, proxy)], Object.assign({ proxyPaths: [proxy] }, extra || {}));
    }

    await test('proxy: original y proxy internos viajan juntos a la misma carpeta, Deshacer devuelve los dos y los re-enlaces de proxy', async function () {
        var P = proxyFixture('x1'), proxy = path.join(P, 'Proxies', 'a_Proxy.mov');
        var plan = await engine.buildPlan(proxySnap(P, proxy));
        var pOp = plan.ops.filter(function (o) { return o.reason === 'proxy'; })[0], mOp = plan.ops.filter(function (o) { return o.source === path.join(P, 'Rodaje', 'a.mp4'); })[0];
        assert.ok(pOp && mOp);
        assert.strictEqual(path.dirname(pOp.dest), path.dirname(mOp.dest), 'misma carpeta');
        assert.ok(plan.ops.indexOf(pOp) < plan.ops.indexOf(mOp), 'primero el proxy: si falla, el original no se mueve');
        assert.strictEqual(pOp.pairId, mOp.pairId);
        assert.ok(!(plan.unused || []).some(function (u) { return u.name === 'a_Proxy.mov' && u.dest !== u.source; }));
        var r = await run(plan);
        assert.deepStrictEqual(r.errors, []);
        var A = path.join(P, 'Proyecto', '_Assets', 'Videos');
        assert.strictEqual(read(path.join(A, 'a.mp4')), 'orig'); assert.strictEqual(read(path.join(A, 'a_Proxy.mov')), 'prox');
        assert.ok(!fs.existsSync(path.join(P, 'Proxies')), 'la carpeta de proxies vacía se retira');
        var rel = r.relinks.filter(function (x) { return x.proxy; });
        assert.strictEqual(rel.length, 1);
        assert.deepStrictEqual([rel[0].nodeId, rel[0].to], ['v1', path.join(A, 'a_Proxy.mov')]);
        assert.ok(r.relinks.some(function (x) { return !x.proxy && x.to === path.join(A, 'a.mp4'); }));
        var u = await undo(plan);
        assert.deepStrictEqual(u.failed, []);
        assert.strictEqual(read(path.join(P, 'Rodaje', 'a.mp4')), 'orig'); assert.strictEqual(read(proxy), 'prox');
        var back = u.relinks.filter(function (x) { return x.proxy; });
        assert.strictEqual(back.length, 1);
        assert.deepStrictEqual([back[0].nodeId, back[0].path], ['v1', proxy]);
        assert.ok(u.relinks.some(function (x) { return !x.proxy && x.path === path.join(P, 'Rodaje', 'a.mp4'); }));
    });

    await test('proxy externo: se copia junto al original y Deshacer retira la copia sin tocar el proxy externo', async function () {
        var P = proxyFixture('x2'), X = dir('x2-ext'), proxy = path.join(X, 'a_Proxy.mov'); write(proxy, 'prox');
        var plan = await engine.buildPlan(proxySnap(P, proxy));
        var pOp = plan.ops.filter(function (o) { return o.reason === 'proxy'; })[0];
        assert.strictEqual(pOp.type, 'copy');
        var r = await run(plan);
        assert.deepStrictEqual(r.errors, []);
        var A = path.join(P, 'Proyecto', '_Assets', 'Videos');
        assert.strictEqual(read(path.join(A, 'a_Proxy.mov')), 'prox'); assert.strictEqual(read(proxy), 'prox', 'el externo sigue');
        var u = await undo(plan);
        assert.deepStrictEqual(u.failed, []);
        assert.ok(!fs.existsSync(path.join(A, 'a_Proxy.mov'))); assert.strictEqual(read(proxy), 'prox');
        assert.ok(u.relinks.some(function (x) { return x.proxy && x.path === proxy; }));
    });

    await test('proxy ya junto al original: no se genera ninguna operación para él', async function () {
        var P = inside('x3'), A = path.join(P, 'Proyecto', '_Assets', 'Videos');
        write(path.join(A, 'a.mp4'), 'orig'); write(path.join(A, 'a_Proxy.mov'), 'prox');
        var proxy = path.join(A, 'a_Proxy.mov');
        var plan = await engine.buildPlan(snap(path.join(P, 'Proyecto'), path.join(P, 'Proyecto', 'E.prproj'), [media('v1', path.join(A, 'a.mp4'), proxy)], { proxyPaths: [proxy] }));
        assert.deepStrictEqual(plan.ops.filter(function (o) { return /a\.mp4|a_Proxy/.test(o.source); }), []);
        assert.ok(!(plan.unused || []).some(function (u) { return u.name === 'a_Proxy.mov' && u.dest !== u.source; }));
    });

    await test('proxy: si el original ya está en su sitio y el proxy está en otra carpeta, el proxy va junto al original', async function () {
        var P = inside('x4'), A = path.join(P, 'Proyecto', '_Assets', 'Videos');
        write(path.join(A, 'a.mp4'), 'orig'); write(path.join(P, 'Proxies', 'a_Proxy.mov'), 'prox');
        var proxy = path.join(P, 'Proxies', 'a_Proxy.mov');
        var plan = await engine.buildPlan(snap(path.join(P, 'Proyecto'), path.join(P, 'Proyecto', 'E.prproj'), [media('v1', path.join(A, 'a.mp4'), proxy)], { proxyPaths: [proxy] }));
        var movers = plan.ops.filter(function (o) { return /a\.mp4|a_Proxy/.test(o.source); });
        assert.strictEqual(movers.length, 1); assert.strictEqual(movers[0].reason, 'proxy'); assert.strictEqual(movers[0].dest, path.join(A, 'a_Proxy.mov'));
        var r = await run(plan);
        assert.deepStrictEqual(r.errors, []);
        assert.strictEqual(read(path.join(A, 'a_Proxy.mov')), 'prox'); assert.strictEqual(read(path.join(A, 'a.mp4')), 'orig');
    });

    await test('proxy, fallo a mitad (falla el ORIGINAL tras mover el proxy): el proxy vuelve a su sitio y no queda ninguno separado', async function () {
        var P = proxyFixture('x5'), proxy = path.join(P, 'Proxies', 'a_Proxy.mov');
        var plan = await engine.buildPlan(proxySnap(P, proxy));
        var real = fsu.moveFile;
        fsu.moveFile = function (src) { if (/a\.mp4$/.test(src)) return Promise.reject(new Error('disco lleno simulado')); return real.apply(fsu, arguments); };
        var r;
        try { r = await run(plan); } finally { fsu.moveFile = real; }
        assert.strictEqual(read(proxy), 'prox', 'proxy de vuelta');
        assert.strictEqual(read(path.join(P, 'Rodaje', 'a.mp4')), 'orig');
        assert.ok(!fs.existsSync(path.join(P, 'Proyecto', '_Assets', 'Videos', 'a_Proxy.mov')));
        assert.deepStrictEqual(r.relinks, [], 'ningún re-enlace huérfano');
        assert.ok(r.errors.some(function (e) { return /disco lleno/.test(e.message); }));
        var u = await engine.undo(engine.logDirFor(plan.projectPath), plan.projectPath);
        assert.deepStrictEqual(u.failed, []);
        assert.ok(u.relinks.every(function (x) { return !x.proxy; }), 'el proxy devuelto no se re-enlaza al deshacer');
        assert.strictEqual(read(proxy), 'prox');
    });

    await test('proxy, fallo a mitad (falla el PROXY): el original no se mueve', async function () {
        var P = proxyFixture('x6'), proxy = path.join(P, 'Proxies', 'a_Proxy.mov');
        var plan = await engine.buildPlan(proxySnap(P, proxy));
        var real = fsu.moveFile;
        fsu.moveFile = function (src) { if (/a_Proxy\.mov$/.test(src)) return Promise.reject(new Error('proxy bloqueado simulado')); return real.apply(fsu, arguments); };
        var r;
        try { r = await run(plan); } finally { fsu.moveFile = real; }
        assert.strictEqual(read(proxy), 'prox'); assert.strictEqual(read(path.join(P, 'Rodaje', 'a.mp4')), 'orig', 'el original sigue junto a su proxy');
        assert.ok(r.errors.some(function (e) { return /proxy bloqueado/.test(e.message); }) && r.errors.some(function (e) { return /su proxy/.test(e.message); }));
        assert.deepStrictEqual(r.relinks, []);
    });

    await test('proxy: colisión de nombres en destino: no se pisa y el proxy queda en la carpeta del original', async function () {
        var P = proxyFixture('x7'), proxy = path.join(P, 'Proxies', 'a_Proxy.mov');
        var A = path.join(P, 'Proyecto', '_Assets', 'Videos'); write(path.join(A, 'a_Proxy.mov'), 'OTRO');
        var plan = await engine.buildPlan(proxySnap(P, proxy));
        var r = await run(plan);
        assert.deepStrictEqual(r.errors, []);
        assert.strictEqual(read(path.join(A, 'a_Proxy.mov')), 'OTRO');
        var names = fs.readdirSync(A).sort();
        assert.strictEqual(names.length, 3, names.join(','));
        var pr = r.relinks.filter(function (x) { return x.proxy; })[0];
        assert.strictEqual(path.dirname(pr.to), A);
        assert.strictEqual(read(pr.to), 'prox');
    });

    await test('proxy en una carpeta protegida (Preview Files): ni el proxy ni el original se mueven, para no separarlos', async function () {
        var P = inside('x8'); write(path.join(P, 'Rodaje', 'a.mp4'), 'orig');
        var proxy = path.join(P, 'Proyecto', 'Adobe Premiere Pro Preview Files', 'a_Proxy.mov'); write(proxy, 'prox');
        var plan = await engine.buildPlan(proxySnap(P, proxy));
        assert.ok(plan.ops.every(function (o) { return o.source !== path.join(P, 'Rodaje', 'a.mp4') && o.reason !== 'proxy'; }));
        assert.ok(plan.warnings.some(function (w) { return /su proxy/.test(w); }));
        await run(plan);
        assert.strictEqual(read(path.join(P, 'Rodaje', 'a.mp4')), 'orig'); assert.strictEqual(read(proxy), 'prox');
    });

    await test('proxy ausente en disco: se avisa y el original se mueve igualmente', async function () {
        var P = inside('x9'); write(path.join(P, 'Rodaje', 'a.mp4'), 'orig');
        var plan = await engine.buildPlan(proxySnap(P, path.join(P, 'Proxies', 'no_existe.mov')));
        assert.ok(plan.warnings.some(function (w) { return /proxy/.test(w) && /no se encuentra/.test(w); }));
        assert.strictEqual(plan.ops.filter(function (o) { return o.reason === 'proxy'; }).length, 0);
        assert.strictEqual(plan.ops.filter(function (o) { return o.type === 'move' && /a\.mp4$/.test(o.source); }).length, 1);
    });

    // ------------------------------------------------------------------ LUT
    function lutFixture(name, prprojContent) {
        var P = inside(name); write(path.join(P, 'Looks', 'warm.cube'), 'LUT'); write(path.join(P, 'Looks', 'cine.look'), 'LOOK');
        if (prprojContent !== undefined) fs.writeFileSync(path.join(P, 'Proyecto', 'E.prproj'), prprojContent);
        return P;
    }
    function lutSnap(P, extra) { return snap(path.join(P, 'Proyecto'), path.join(P, 'Proyecto', 'E.prproj'), itemsOf(P), extra); }

    await test('LUT que el proyecto no menciona: va a Proyecto/_Assets/LUT, pide confirmación y Deshacer lo devuelve', async function () {
        var P = lutFixture('l1', xml(['/otra/ruta/x.mp4']));
        var plan = await engine.buildPlan(lutSnap(P));
        var luts = plan.ops.filter(function (o) { return o.reason === 'lut'; });
        assert.strictEqual(luts.length, 2);
        luts.forEach(function (o) { assert.strictEqual(path.dirname(o.dest), path.join(P, 'Proyecto', '_Assets', 'LUT')); });
        assert.ok(plan.confirmations.some(function (c) { return /LUT/.test(c) && /Lumetri/.test(c); }));
        assert.strictEqual(plan.summary.luts, 2);
        var r = await run(plan);
        assert.deepStrictEqual(r.errors, []);
        assert.strictEqual(read(path.join(P, 'Proyecto', '_Assets', 'LUT', 'warm.cube')), 'LUT');
        var u = await undo(plan);
        assert.deepStrictEqual(u.failed, []);
        assert.strictEqual(read(path.join(P, 'Looks', 'warm.cube')), 'LUT');
    });

    await test('LUT que el .prproj guardado menciona (gzip o texto plano, con %20): NO se toca', async function () {
        var P = lutFixture('l2', xml([], '<Lumetri><Look>/Volumes/X/Looks/warm.cube</Look><Input>cine%20.look</Input></Lumetri>'));
        write(path.join(P, 'Looks', 'cine .look'), 'LOOK2');
        var plan = await engine.buildPlan(lutSnap(P));
        var moved = plan.ops.filter(function (o) { return o.reason === 'lut'; }).map(function (o) { return path.basename(o.source); });
        assert.deepStrictEqual(moved, ['cine.look'], 'solo el que el proyecto no menciona');
        var kept = plan.unused.filter(function (u) { return u.reason === 'LUT en uso'; }).map(function (u) { return u.name; }).sort();
        assert.deepStrictEqual(kept, ['cine .look', 'warm.cube']);
        await run(plan);
        assert.strictEqual(read(path.join(P, 'Looks', 'warm.cube')), 'LUT');
        // texto plano
        var P2 = lutFixture('l2b', '<Project><X>warm.cube</X></Project>');
        var plan2 = await engine.buildPlan(lutSnap(P2));
        assert.ok(plan2.unused.some(function (u) { return u.name === 'warm.cube' && u.reason === 'LUT en uso'; }));
    });

    await test('LUT: si no se puede leer el proyecto guardado, no se mueve ninguno y se avisa', async function () {
        var P = lutFixture('l3', Buffer.from([0x1f, 0x8b, 0x00, 0x01, 0x02]));
        var plan = await engine.buildPlan(lutSnap(P));
        assert.strictEqual(plan.ops.filter(function (o) { return o.reason === 'lut'; }).length, 0);
        assert.ok(plan.unused.some(function (u) { return u.name === 'warm.cube' && u.reason === 'LUT sin comprobar'; }));
        assert.ok(plan.warnings.some(function (w) { return /LUT se quedan/.test(w); }));
    });

    await test('LUT: una versión hermana del proyecto que lo menciona también lo protege', async function () {
        var P = lutFixture('l4', xml([])); fs.writeFileSync(path.join(P, 'Proyecto', 'E_v2.prproj'), xml([], '<Look>cine.look</Look>'));
        var plan = await engine.buildPlan(lutSnap(P));
        var moved = plan.ops.filter(function (o) { return o.reason === 'lut'; }).map(function (o) { return path.basename(o.source); });
        assert.deepStrictEqual(moved, ['warm.cube']);
    });

    await test('LUT: funcionan aunque los ajustes guardados de v2.5.0 no tengan categoría LUT, y los de _Assets/LUT no se mueven', async function () {
        var P = lutFixture('l5', xml([])); write(path.join(P, 'Proyecto', '_Assets', 'LUT', 'ya.cube'), 'YA');
        var plan = await engine.buildPlan(lutSnap(P, { categories: CATS }));
        assert.ok(plan.ops.some(function (o) { return o.reason === 'lut'; }));
        assert.ok(plan.ops.every(function (o) { return o.source !== path.join(P, 'Proyecto', '_Assets', 'LUT', 'ya.cube'); }));
        var withCat = await engine.buildPlan(lutSnap(P, { categories: Object.assign({}, CATS, { 'LUT': ['cube', 'look'] }) }));
        assert.strictEqual(withCat.ops.filter(function (o) { return o.reason === 'lut'; }).length, 2);
    });

    // ------------------------------------------------------------------ máscaras (.prm/.prmf/.mask)
    function maskFixture(name) {
        var P = inside(name);
        write(path.join(P, 'Rodaje', 'borde.prmf'), 'M1'); write(path.join(P, 'Rodaje', 'viñeta.PRM'), 'M2'); write(path.join(P, 'Masks', 'cara.mask'), 'M3');
        return P;
    }
    await test('máscaras: .prm/.prmf/.mask van a Mascaras (no a «No usados»), con confirmación y Deshacer', async function () {
        var P = maskFixture('m1');
        var plan = await engine.buildPlan(snap(path.join(P, 'Proyecto'), path.join(P, 'Proyecto', 'E.prproj'), itemsOf(P), { categories: Object.assign({}, CATS, { 'Mascaras': ['prm', 'prmf', 'mask'] }) }));
        var masks = plan.ops.filter(function (o) { return o.reason === 'mascara'; });
        assert.strictEqual(masks.length, 3);
        masks.forEach(function (o) { assert.strictEqual(path.dirname(o.dest), path.join(P, 'Proyecto', '_Assets', 'Mascaras')); });
        assert.ok(plan.ops.every(function (o) { return !/_No usados/.test(o.dest) || !/\.(prm|prmf|mask)$/i.test(o.dest); }));
        assert.ok(plan.confirmations.some(function (c) { return /máscara/.test(c) && /Mascaras/.test(c); }));
        assert.strictEqual(plan.summary.masks, 3);
        var r = await run(plan);
        assert.deepStrictEqual(r.errors, []);
        assert.strictEqual(read(path.join(P, 'Proyecto', '_Assets', 'Mascaras', 'borde.prmf')), 'M1');
        assert.ok(!fs.existsSync(path.join(P, 'Proyecto', '_Assets', '_No usados', 'Mascaras')));
        var u = await undo(plan);
        assert.deepStrictEqual(u.failed, []);
        assert.strictEqual(read(path.join(P, 'Rodaje', 'borde.prmf')), 'M1'); assert.strictEqual(read(path.join(P, 'Masks', 'cara.mask')), 'M3');
    });

    await test('máscaras: categoría implícita si el ajuste guardado no trae Mascaras, y una categoría propia con otro nombre se respeta', async function () {
        var P = maskFixture('m2');
        var plan = await engine.buildPlan(snap(path.join(P, 'Proyecto'), path.join(P, 'Proyecto', 'E.prproj'), itemsOf(P), { categories: CATS }));
        var masks = plan.ops.filter(function (o) { return o.reason === 'mascara'; });
        assert.strictEqual(masks.length, 3);
        assert.ok(masks.every(function (o) { return path.dirname(o.dest) === path.join(P, 'Proyecto', '_Assets', 'Mascaras'); }));
        var P2 = maskFixture('m3');
        var plan2 = await engine.buildPlan(snap(path.join(P2, 'Proyecto'), path.join(P2, 'Proyecto', 'E.prproj'), itemsOf(P2), { categories: Object.assign({}, CATS, { 'Recortes': ['prmf', 'mask'] }) }));
        var dirs = plan2.ops.filter(function (o) { return o.reason === 'mascara'; }).map(function (o) { return path.basename(path.dirname(o.dest)); }).sort();
        assert.deepStrictEqual(dirs, ['Mascaras', 'Recortes', 'Recortes']);
    });

    await test('máscaras: una máscara que usa otra versión del proyecto o que ya está en assets no se mueve', async function () {
        var P = inside('m4'); write(path.join(P, 'Proyecto', '_Assets', 'Mascaras', 'ya.prmf'), 'YA'); write(path.join(P, 'Rodaje', 'v2.prmf'), 'V2');
        fs.writeFileSync(path.join(P, 'Proyecto', 'E_v2.prproj'), xml([path.join(P, 'Rodaje', 'v2.prmf')]));
        var plan = await engine.buildPlan(snap(path.join(P, 'Proyecto'), path.join(P, 'Proyecto', 'E.prproj'), itemsOf(P)));
        assert.strictEqual(plan.ops.filter(function (o) { return o.reason === 'mascara'; }).length, 0);
        assert.ok(plan.unused.some(function (u) { return u.name === 'v2.prmf' && u.reason === 'otra versión'; }));
    });

    // ------------------------------------------------------------------ ajuste guardado del nombre de assets
    await test('ajuste guardado: «01 Assets» (antiguo valor por defecto) pasa a «_Assets»; un nombre propio se respeta', function () {
        var main = read(path.join(__dirname, '../plugin/com.binflow.organizer/main.js'));
        assert.ok(/saved\.assetsFolderName === '01 Assets'\) \? '_Assets'/.test(main), 'migración al cargar');
        assert.ok(/profile\.assetsFolderName === '01 Assets'\) \? '_Assets'/.test(main), 'plantillas importadas');
        var ext = read(path.join(__dirname, '../plugin/com.binflow.organizer/host/ext.jsx'));
        assert.ok(/config\.assetsFolderName \|\| '_Assets'/.test(ext));
        assert.ok(!/\|\| '01 Assets'/.test(main + ext), 'ningún valor por defecto antiguo');
    });

    console.log('\n' + passed + '/' + n + ' pruebas correctas' + (process.exitCode ? ' — HAY FALLOS' : ''));
})();
