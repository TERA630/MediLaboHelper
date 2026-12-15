(function (global) {
  'use strict';

  function toRenalViewModel(domainResult) {
    var messages = domainResult && domainResult.messages ? domainResult.messages.slice() : [];
    if (domainResult && typeof domainResult.calculatedPlasmaOsmolality === 'number') {
      messages.unshift('血漿浸透圧（計算値）：' + domainResult.calculatedPlasmaOsmolality.toFixed(1) + ' mOsm/kg H₂O');
    }
    return {
      messages: messages
    };
  }

  function runRenalUsecase(inputPort) {
    var domainResult = global.MedcalcDomain.calculateRenal(inputPort);
    return toRenalViewModel(domainResult);
  }

  global.MedcalcUsecase = global.MedcalcUsecase || {};
  global.MedcalcUsecase.runRenal = runRenalUsecase;
})(window);
