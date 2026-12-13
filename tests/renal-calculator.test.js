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

  window.MedcalcDom = {
    getNum: function (id) { return id === 'urine_osmolality' ? 500 : id === 'plasma_osmolality' ? 290 : null; },
    getSelectValue: function () { return 'ckd_eval'; }
  };
  window.MedcalcInputReaders.readPatientContext = function () { return {}; };
  var input = window.MedcalcInputReaders.readRenalInput();
  if (input.urineOsmolality !== 500 || input.plasmaOsmolality !== 290) throw new Error('Osmolality input mapping');
  count++;
  window.renalTestResult = 'PASS: ' + count + ' renal checks';
})();
