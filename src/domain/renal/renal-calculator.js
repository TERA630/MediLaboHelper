(function (global) {
  'use strict';

  var PLASMA_OSMOLALITY_RANGES = [
    { min: 0, max: 275, label: 'LOW' },
    { min: 275, max: Infinity, label: 'OTHER' }
  ];
  var URINE_OSMOLALITY_RANGES = [
    { min: 0, max: 100, label: 'DILUTE' },
    { min: 100, max: 260, label: 'INTERMEDIATE' },
    { min: 260, max: Infinity, label: 'HIGH' }
  ];
  var OSMOLALITY_EVIDENCE_RULES = [
    { source: 'plasma', label: 'LOW', code: 'LOW_PLASMA' },
    { source: 'urine', label: 'DILUTE', code: 'DILUTE_URINE' },
    // 260ちょうどは分類上HIGHだが、評価条件は厳密な「260超」。
    { source: 'urine', label: 'HIGH', exclusiveMin: 260, code: 'HIGH_URINE' }
  ];
  var OSMOLALITY_DECISION_TABLE = [
    { requiredCodes: ['LOW_PLASMA', 'DILUTE_URINE'], minScore: 2, message: '尿は適切に希釈' },
    { requiredCodes: ['LOW_PLASMA', 'HIGH_URINE'], minScore: 2, message: '希釈反応欠如' }
  ];

  function isNonNegativeNumber(value) {
    return typeof value === 'number' && isFinite(value) && value >= 0;
  }

  function classifyByRange(value, ranges) {
    if (!isNonNegativeNumber(value)) return null;
    for (var i = 0; i < ranges.length; i++) {
      if (ranges[i].min <= value && value < ranges[i].max) return ranges[i];
    }
    return null;
  }

  function evaluateOsmolality(plasma, urine) {
    var values = { plasma: plasma, urine: urine };
    var findings = {
      plasma: classifyByRange(plasma, PLASMA_OSMOLALITY_RANGES),
      urine: classifyByRange(urine, URINE_OSMOLALITY_RANGES)
    };
    var atoms = OSMOLALITY_EVIDENCE_RULES.filter(function (rule) {
      var finding = findings[rule.source];
      return finding && finding.label === rule.label &&
        (typeof rule.exclusiveMin === 'undefined' || values[rule.source] > rule.exclusiveMin);
    }).map(function (rule) {
      return {
        target: 'URINE_DILUTION_RESPONSE', code: rule.code, source: rule.source,
        direction: 'support', weight: 1, confidence: 'strong', message: ''
      };
    });
    var score = atoms.reduce(function (total, atom) { return total + atom.weight; }, 0);
    var codes = atoms.map(function (atom) { return atom.code; });
    return OSMOLALITY_DECISION_TABLE.filter(function (rule) {
      return score >= rule.minScore && rule.requiredCodes.every(function (code) {
        return codes.indexOf(code) >= 0;
      });
    }).map(function (rule) { return rule.message; });
  }

  function calculateRenalDomain(input) {
    var age = input.age;
    var weight = input.weight;
    var height = input.height;
    var scr = input.scr;
    var bun = input.bun;
    var cys = input.cys;
    var na = input.na;
    var k = input.k;
    var ua = input.ua;
    var ucr = input.ucr;
    var una = input.una;
    var uk = input.uk;
    var uua = input.uua;
    var uun = input.uun;
    var gender = input.gender;
    var evalMode = input.evalMode || 'ckd_eval';

    var messages = [];
    var calculatedPlasmaOsmolality = null;
    if (isNonNegativeNumber(na) && na > 0 &&
        isNonNegativeNumber(input.glucose) && isNonNegativeNumber(bun)) {
      var calculated = 2 * na + input.glucose / 18 + bun / 2.8;
      if (isFinite(calculated)) calculatedPlasmaOsmolality = calculated;
    }
    // 実測値を優先。空欄（null / undefined）の場合のみ計算値を使用する。
    var hasMeasuredPlasma = input.plasmaOsmolality !== null && typeof input.plasmaOsmolality !== 'undefined';
    var evaluationPlasma = hasMeasuredPlasma ? input.plasmaOsmolality : calculatedPlasmaOsmolality;
    var osmolalityMessages = evaluateOsmolality(evaluationPlasma, input.urineOsmolality);
    if (osmolalityMessages.length) {
      messages.push('尿浸透圧：' + input.urineOsmolality + 'mOsm → ' + osmolalityMessages[0]);
    }
    var abnormalNa = na > 0 && (na < 135 || na > 145);
    var lowK = k > 0 && k < 3.5;
    var highK = k > 5.0;
    var hasUrineNa = typeof una === 'number' && isFinite(una) && una >= 0;
    var hasUrineK = typeof uk === 'number' && isFinite(uk) && uk >= 0;

    // BMI 計算と体型判定
    var bmi = null;
    var bodyType = null;
    if (height && weight) {
      bmi = weight / ((height / 100) * (height / 100));
      bodyType = bmi < 18.5 ? 'lean' : (bmi < 25 ? 'normal' : 'obese');
    }

    var bsa = (height && weight)
      ? 0.007184 * Math.pow(height, 0.725) * Math.pow(weight, 0.425)
      : null;

    // 計算結果を個別に格納
    var calcResults = {
      standardEgfrcr: null,
      gStage: null,
      individualEgfrcr: null,
      eccr: null,
      eccrBsa: null,
      egfrcys: null,
      individualEgfrcys: null,
      feun: null,
      fena: null,
      fek: null,
      feua: null,
      naKRatio: null,
      saltEstimate: null,
      kEstimate: null
    };

    // eGFRcr 関連の計算
    if (age && scr && gender) {
      var sexFactor = (gender === 'female') ? 0.739 : 1;
      var egfrcr = 194 * Math.pow(scr, -1.094) * Math.pow(age, -0.287) * sexFactor;

      var gStage =
        egfrcr >= 90 ? 'G1: 正常または高値' :
        egfrcr >= 60 ? 'G2: 軽度低下' :
        egfrcr >= 45 ? 'G3a: 軽度〜中等度低下' :
        egfrcr >= 30 ? 'G3b: 中等度〜高度低下' :
        egfrcr >= 15 ? 'G4: 高度低下' :
        'G5: 末期腎不全';

      calcResults.standardEgfrcr = egfrcr;
      calcResults.gStage = gStage;

      if (bsa) {
        calcResults.individualEgfrcr = egfrcr * (bsa / 1.73);
      }

      if (weight) {
        var eccr = ((140 - age) * weight * ((gender === 'female') ? 0.85 : 1)) / (72 * scr);
        calcResults.eccr = eccr;

        if (bsa) {
          calcResults.eccrBsa = eccr * (1.73 / bsa);
        }
      }
    }

    // eGFRcys 関連の計算
    if (age && cys && gender) {
      var sexFactor2 = (gender === 'female') ? 0.82 : 1;
      var egfrcys = 104 * Math.pow(cys / sexFactor2, -1.019) * Math.pow(age, -0.996);
      calcResults.egfrcys = egfrcys;

      if (bsa) {
        calcResults.individualEgfrcys = egfrcys * (bsa / 1.73);
      }
    }

    // FE/比率関連の計算
    if (bun && scr && ucr && uun) {
      var feun = (uun * scr) / (bun * ucr) * 100;
      calcResults.feun = feun;
    }

    if (na > 0 && scr > 0 && ucr > 0 && hasUrineNa) {
      var fena = (una * scr) / (na * ucr) * 100;
      calcResults.fena = fena;
    }

    if (k > 0 && scr > 0 && ucr > 0 && hasUrineK) {
      var fek = (uk * scr) / (k * ucr) * 100;
      calcResults.fek = fek;
    }

    if (ua && scr && ucr && uua) {
      var feua = (uua * scr) / (ua * ucr) * 100;
      calcResults.feua = feua;
    }

    if (una && uk) {
      calcResults.naKRatio = una / uk;
    }

    if (una && ucr) {
      var naExcretion = 21.98 * Math.pow(una / ucr, 0.392);
      calcResults.saltEstimate = naExcretion * 58.5 / 1000;
    }

    if (uk && ucr) {
      var kExcretion = 10.15 * Math.pow(uk / ucr, 0.517);
      calcResults.kEstimate = kExcretion;
    }

    // ===== モード別メッセージフィルタリング =====
    if (evalMode === 'ckd_eval') {
      // CKD評価モード：標準化eGFRのみ表示
      if (calcResults.standardEgfrcr !== null) {
        messages.push('標準化eGFRcr: ' + calcResults.standardEgfrcr.toFixed(1) + ' mL/min/1.73m² ⇒ ' + calcResults.gStage);
      }
    } else if (evalMode === 'drug_dose') {
      // 薬剤投与モード
      if (bodyType === 'lean') {
        // やせ型
        if (calcResults.standardEgfrcr !== null) {
          messages.push('標準化eGFRcr: ' + calcResults.standardEgfrcr.toFixed(1) + ' mL/min/1.73m² ⇒ ' + calcResults.gStage);
        }
        if (calcResults.individualEgfrcr !== null) {
          messages.push('個別化eGFRcr: ' + calcResults.individualEgfrcr.toFixed(1) + ' mL/min');
        }
        if (calcResults.eccr !== null) {
          messages.push('eCCr: ' + calcResults.eccr.toFixed(1) + ' mL/min');
        }
        if (calcResults.egfrcys === null) {
          messages.push('⇒ 低筋肉量で過大評価しやすいのでCys測定推奨');
        }
      } else if (bodyType === 'normal') {
        // 標準体型
        if (calcResults.individualEgfrcr !== null) {
          messages.push('個別化eGFRcr: ' + calcResults.individualEgfrcr.toFixed(1) + ' mL/min');
        }
        if (calcResults.eccr !== null) {
          messages.push('eCCr: ' + calcResults.eccr.toFixed(1) + ' mL/min');
        }
      } else if (bodyType === 'obese') {
        // 肥満型
        if (calcResults.individualEgfrcr !== null) {
          messages.push('個別化eGFRcr: ' + calcResults.individualEgfrcr.toFixed(1) + ' mL/min');
        }
        
        // 理想体重でのeCCrを計算
        if (age && scr && height && gender) {
          var idealWeight = (gender === 'female') 
            ? (height - 100) * 0.85 
            : (height - 100) * 0.9;
          var eccrIdeal = ((140 - age) * idealWeight * ((gender === 'female') ? 0.85 : 1)) / (72 * scr);
          messages.push('eCCr（理想体重）: ' + eccrIdeal.toFixed(1) + ' mL/min');
          messages.push('⇒ 実体重で過大評価しやすいため理想体重で算出');
        }
      }
    }

    // 電解質・その他指標は常に表示（モードに関わらず）
    if (calcResults.feun !== null) {
      messages.push('FEUN: ' + calcResults.feun.toFixed(2) + ' %');
      if (scr > 1.2) {
        var noteFeun =
          calcResults.feun > 50 ? '尿素再吸収破綻、腎性：急性尿細管壊死' :
          calcResults.feun < 35 ? '抗利尿状態、腎前性を示唆' :
          '';
        if (noteFeun) messages.push('⇒ ' + noteFeun);
      }
    }

    if (calcResults.fena !== null) {
      messages.push('FENa: ' + calcResults.fena.toFixed(2) + ' %');
      if (abnormalNa && calcResults.fena < 1) {
        messages.push('⇒ 腎臓のNa保持亢進');
      }
    }

    if (abnormalNa && hasUrineNa) {
      messages.push('尿中Na: ' + una + ' mEq/L ⇒ ' +
        (una <= 30 ? '有効循環血漿量低下示唆' : '腎性Na喪失'));
    }

    if (calcResults.fek !== null) {
      messages.push('FEK: ' + calcResults.fek.toFixed(2) + ' %');
      if (highK && calcResults.fek > 15) {
        messages.push('⇒ 腎臓のK排泄反応あり');
      } else if (lowK && calcResults.fek < 4) {
        messages.push('⇒ 腎臓のK保持反応あり');
      } else if (lowK && calcResults.fek > 10) {
        messages.push('⇒ 腎性喪失の可能性');
      }
    }

    if ((lowK || highK) && hasUrineK && ucr > 0) {
      // 尿K (mEq/L) / 尿Cr (mg/dL) を mEq/gCr に換算する。
      var urineKCrRatio = uk / ucr * 100;
      var noteKCr = lowK
        ? (urineKCrRatio > 13 ? ' ⇒ 腎性喪失の可能性' : ' ⇒ 腎臓のK保持反応あり')
        : '';
      messages.push('尿中K/Cr比: ' + urineKCrRatio.toFixed(2) + ' mEq/gCr' + noteKCr);
    }

    if (calcResults.feua !== null) {
      var noteFeua =
        calcResults.feua < 10 ? (scr > 1.2 ? '尿酸排泄低下。あるいは腎前性' : '尿酸排泄低下') :
        calcResults.feua <= 15 ? '境界領域' :
        '尿酸産生過剰型';
      messages.push('FEUa: ' + calcResults.feua.toFixed(2) + ' % ⇒ ' + noteFeua);
    }

    if (calcResults.naKRatio !== null) {
      var ratio = calcResults.naKRatio;
      var status = ratio < 2 ? '理想的' : ratio < 4 ? '目標内' : '目標未達成';
      messages.push('尿中Na/K比: ' + ratio.toFixed(2) + '（' + status + '）');
    }

    if (calcResults.saltEstimate !== null) {
      messages.push('推定食塩摂取量: ' + calcResults.saltEstimate.toFixed(1) + ' g/day（田中法）');
    }

    if (calcResults.kEstimate !== null) {
      messages.push('推定K摂取量: ' + calcResults.kEstimate.toFixed(1) + ' mEq/day（田中法）');
    }

    return { messages: messages, calculatedPlasmaOsmolality: calculatedPlasmaOsmolality };
  }

  global.MedcalcDomain = global.MedcalcDomain || {};
  global.MedcalcDomain.calculateRenal = calculateRenalDomain;
})(window);
