const round = value => Math.round((value + Number.EPSILON) * 100) / 100;

export function allocation(total, essential, reserve, flexible, target) {
  const remaining = total - essential - reserve - flexible;
  const share = total > 0 ? Math.max(0, Math.min(100,reserve / total * 100)) : 0;
  return { remaining, reaches: reserve >= target, share };
}

export function purchasingPower(amount, annualPercent, years) {
  const factor = (1 + annualPercent / 100) ** years;
  return { futureCost: round(amount * factor), real: round(amount / factor) };
}

export function growth(initial, deposit, rate, years) {
  const monthlyRate = rate / 1200;
  let balance = initial;
  const timeline = [{ year: 0, balance: initial, principal: initial }];
  for (let month = 1; month <= years * 12; month++) {
    balance = balance * (1 + monthlyRate) + deposit;
    if (month % 12 === 0) timeline.push({year:month/12, balance:round(balance), principal:initial + deposit * month});
  }
  const last = timeline.at(-1);
  return { ...last, interest: round(last.balance - last.principal), timeline };
}

export function loan(principal, rate, months, fee = 0, kind = "annuity") {
  const monthlyRate = rate / 1200;
  const portion = principal / months;
  // Closed-form interest on the declining balance for equal-principal payments.
  const uniform = monthlyRate ? principal * monthlyRate / -Math.expm1(-months * Math.log1p(monthlyRate)) : portion;
  const differentiated = kind === "declining";
  const total = differentiated ? principal + monthlyRate * principal * (months + 1) / 2 : uniform * months;
  return { first:round(differentiated ? portion + principal * monthlyRate : uniform),
    last:round(differentiated ? portion * (1 + monthlyRate) : uniform), total:round(total + fee), excess:round(total + fee - principal) };
}

// Q demand = demand - 2P. Q supply = supply + 2P.
export function equilibrium(demand, supply) {
  const price = (demand - supply) / 4;
  return { price, quantity: supply + 2 * price };
}
