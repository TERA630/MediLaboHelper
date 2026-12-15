(function () {
  'use strict';
  var count = 0;
  function check(input, expected, absent) {
    var text = window.MedcalcDomain.calculateRenal(input).messages.join('\n');
    var i;
    for (i = 0; i < expected.length; i++) {
      if (text.indexOf(expected[i]) < 0) throw new Error('Missing ' + expected[i] + '\n' + text);
    }
    for (i = 0; i < (absent || []).length; i++) {
      if (text.indexOf(absent[i]) >= 0) throw new Error('Unexpected ' + absent[i] + '\n' + text);
    }
    count++;
  }
  check({na:134,una:30,scr:1,ucr:100}, ['腎臓のNa保持亢進','有効循環血漿量低下示唆'], ['腎前性']);
  check({na:146,una:31,scr:2,ucr:100}, ['腎臓のNa保持亢進','腎性Na喪失'], ['腎前性']);
  check({na:130,una:130,scr:1,ucr:100}, ['FENa: 1.00'], ['Na保持亢進']);
  check({na:130,una:30}, ['有効循環血漿量低下示唆'], ['FENa:']);
  check({na:130,una:0}, ['有効循環血漿量低下示唆']);
  check({na:135,una:30,scr:2,ucr:100}, [], ['Na保持亢進','有効循環','腎前性']);
  check({na:145,una:31,scr:2,ucr:100}, [], ['Na保持亢進','腎性Na喪失']);
  check({una:30,scr:1,ucr:100}, [], ['有効循環','FENa:']);
  check({na:130,una:null,scr:1,ucr:100}, [], ['有効循環','FENa:']);
  check({k:6,uk:96,scr:1,ucr:100}, ['FEK: 16.00','腎臓のK排泄反応あり','尿中K/Cr比: 96.00 mEq/gCr']);
  check({k:6,uk:90,scr:1,ucr:100}, ['FEK: 15.00'], ['K排泄反応あり']);
  check({k:3,uk:9,scr:1,ucr:100}, ['FEK: 3.00 %\n⇒ 腎臓のK保持反応あり']);
  check({k:3,uk:12,scr:1,ucr:100}, ['FEK: 4.00 %\n尿中K/Cr比:']);
  check({k:3,uk:30,scr:1,ucr:100}, ['FEK: 10.00 %\n尿中K/Cr比:']);
  check({k:3,uk:33,scr:1,ucr:100}, ['FEK: 11.00 %\n⇒ 腎性喪失の可能性']);
  check({k:3,uk:26,ucr:200}, ['尿中K/Cr比: 13.00 mEq/gCr ⇒ 腎臓のK保持反応あり'], ['FEK:']);
  check({k:3,uk:28,ucr:200}, ['尿中K/Cr比: 14.00 mEq/gCr ⇒ 腎性喪失の可能性']);
  check({k:3.5,uk:30,scr:1,ucr:100}, ['FEK:'], ['尿中K/Cr比:','K保持反応','腎性喪失']);
  check({k:5,uk:90,scr:1,ucr:100}, ['FEK:'], ['尿中K/Cr比:','K排泄反応']);
  check({k:null,uk:30,scr:1,ucr:100}, [], ['尿中K/Cr比:','FEK:']);
  check({k:3,uk:null,scr:1,ucr:100}, [], ['尿中K/Cr比:','FEK:']);
  check({k:3,uk:30,scr:1,ucr:0}, [], ['尿中K/Cr比:','FEK:']);
  check({k:3,uk:0,scr:1,ucr:100}, ['FEK: 0.00','尿中K/Cr比: 0.00 mEq/gCr ⇒ 腎臓のK保持反応あり']);
  check({scr:1.2,ua:6,ucr:100,uua:40}, ['尿酸排泄低下'], ['腎前性']);
  check({scr:1.3,ua:6,ucr:100,uua:40}, ['尿酸排泄低下。あるいは腎前性']);
  check({urineOsmolality:500,plasmaOsmolality:290}, [], ['浸透圧']);

  var dilutionComments = ['尿は適切に希釈', '希釈反応欠如'];
  [99.9, 100, 180, 260, 260.1].forEach(function (urine) {
    [259.9, 260, 274.9, 275, 275.1].forEach(function (plasma) {
      var expected = plasma < 275 && urine < 100 ? [dilutionComments[0]] :
        plasma < 275 && urine > 260 ? [dilutionComments[1]] : [];
      check({plasmaOsmolality: plasma, urineOsmolality: urine}, expected,
        dilutionComments.filter(function (comment) { return expected.indexOf(comment) < 0; }));
    });
  });
  check({na:120,glucose:180,bun:14,urineOsmolality:50}, ['尿浸透圧：50mOsm → ' + dilutionComments[0]], ['に基づく評価']);
  check({na:120,glucose:180,bun:14,urineOsmolality:300,evalMode:'drug_dose'}, ['尿浸透圧：300mOsm → ' + dilutionComments[1]], ['に基づく評価']);
  check({na:120,glucose:180,bun:14,plasmaOsmolality:290,urineOsmolality:50}, [], dilutionComments);
  check({na:140,glucose:180,bun:14,plasmaOsmolality:250,urineOsmolality:50}, ['尿浸透圧：50mOsm → ' + dilutionComments[0]]);
  check({plasmaOsmolality:250}, [], dilutionComments);
  check({urineOsmolality:50}, [], dilutionComments);
  [null, undefined, NaN, Infinity, -1, '50'].forEach(function (invalid) {
    check({plasmaOsmolality:250,urineOsmolality:invalid}, [], dilutionComments);
    check({plasmaOsmolality:invalid,urineOsmolality:50}, [], dilutionComments);
    ['na', 'glucose', 'bun'].forEach(function (key) {
      var values = {na:140,glucose:180,bun:14};
      values[key] = invalid;
      if (window.MedcalcDomain.calculateRenal(values).calculatedPlasmaOsmolality !== null) {
        throw new Error('Invalid calculation input accepted: ' + key + '=' + invalid);
      }
      count++;
    });
  });
  if (window.MedcalcDomain.calculateRenal({na:140,glucose:180,bun:14}).calculatedPlasmaOsmolality !== 295) {
    throw new Error('Calculated plasma osmolality formula');
  }
  if (window.MedcalcDomain.calculateRenal({na:120,glucose:0,bun:0}).calculatedPlasmaOsmolality !== 240) {
    throw new Error('Zero glucose/BUN must be accepted');
  }
  count += 2;
  // 表示では275.0に丸められても、判定には丸める前の値を使う。
  check({na:130,glucose:89.64,bun:28,urineOsmolality:50}, [dilutionComments[0]]);
  check({na:130,glucose:90,bun:28,urineOsmolality:50}, [], dilutionComments);

  window.MedcalcDom = {
    getNum: function (id) { return id === 'urine_osmolality' ? 500 : id === 'plasma_osmolality' ? 290 : id === 'renal_glucose' ? 180 : null; },
    getSelectValue: function () { return 'ckd_eval'; }
  };
  window.MedcalcInputReaders.readPatientContext = function () { return {}; };
  var input = window.MedcalcInputReaders.readRenalInput();
  if (input.urineOsmolality !== 500 || input.plasmaOsmolality !== 290) throw new Error('Osmolality input mapping');
  if (input.glucose !== 180) throw new Error('Random glucose input mapping');
  count++;
  window.renalTestResult = 'PASS: ' + count + ' renal checks';
})();
