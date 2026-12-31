'use strict';

// IRS Uniform Lifetime Table (effective 2022). Distribution period in years.
const UNIFORM_LIFETIME = {
  72: 27.4, 73: 26.5, 74: 25.5, 75: 24.6, 76: 23.7, 77: 22.9, 78: 22.0,
  79: 21.1, 80: 20.2, 81: 19.4, 82: 18.5, 83: 17.7, 84: 16.8, 85: 16.0,
  86: 15.2, 87: 14.4, 88: 13.7, 89: 12.9, 90: 12.2, 91: 11.5, 92: 10.8,
  93: 10.1, 94:  9.5, 95:  8.9, 96:  8.4, 97:  7.8, 98:  7.3, 99:  6.8,
 100:  6.4,101:  6.0,102:  5.6,103:  5.2,104:  4.9,105:  4.6,106:  4.3,
 107:  4.1,108:  3.9,109:  3.7,110:  3.5,111:  3.4,112:  3.3,113:  3.1,
 114:  3.0,115:  2.9,116:  2.8,117:  2.7,118:  2.5,119:  2.3,120:  2.0
};

function divisorForAge(age) {
  if (age < 72) return null;
  if (age >= 120) return 2.0;
  return UNIFORM_LIFETIME[age];
}

function rmdStartAge(currentAge) {
  // Match the basic model’s reference year.
  const birthYear = 2026 - currentAge;
  if (birthYear <= 1950) return 72;
  if (birthYear <= 1959) return 73;
  return 75;
}

function project({years, start, age, growth, expense, roth, tax}) {
  const startAge = rmdStartAge(age);
  const rate = growth / 100;
  const afterTax = 1 - tax / 100;
  // At 100% withholding no finite distribution can fund a positive budget.
  // The withdrawal below is always capped by the available balance.
  const grossExpense = expense === 0 ? 0 : afterTax > 0 ? expense / afterTax : Infinity;
  const target = grossExpense + roth;
  const rows = [{
    year: 0, age, beginBal: start, growth: 0, rmd: 0, addl: 0,
    conversion: 0, rothExpense: 0, totalW: 0, taxWithheld: 0, netCash: 0, endBal: start, rothTotal: 0
  }];
  for (let year = 1; year <= years; year++) {
    const prior = rows[year - 1];
    const currentAge = age + year;
    const beginBal = prior.endBal;
    const gain = beginBal * rate;
    const available = beginBal + gain;
    const rmd = currentAge >= startAge ? Math.min(available, beginBal / divisorForAge(currentAge)) : 0;
    const addl = Math.min(available - rmd, Math.max(0, target - rmd));
    const nonRoth = rmd + addl;
    const endBal = available - rmd - addl;

    // A surplus can fund a conversion. A deficit draws on the existing Roth.
    const surplus = nonRoth - grossExpense;
    const conversion = Math.min(roth, addl, Math.max(0, surplus));
    const grownRoth = prior.rothTotal * (1 + rate);
    const nonRothCash = (nonRoth - conversion) * afterTax;
    const rothExpense = surplus < 0 ? Math.min(grownRoth, Math.max(0, expense - nonRothCash)) : 0;
    const rothTotal = grownRoth - rothExpense + conversion * afterTax;
    rows.push({
      year, age: currentAge, beginBal, growth: gain, rmd, addl, conversion, rothExpense,
      totalW: nonRoth + rothExpense, taxWithheld: nonRoth * tax / 100,
      netCash: nonRothCash + rothExpense,
      endBal, rothTotal
    });
  }
  return { startAge, rows, grossExpense };
}

const columns = [
  ['year', 'Year'], ['age', 'Age'], ['beginBal', 'Begin non-Roth balance'],
  ['growth', 'Non-Roth growth'], ['rmd', 'RMD'], ['addl', 'Additional non-Roth'],
  ['conversion', 'Roth conversion'], ['rothExpense', 'Roth for expenses'],
  ['totalW', 'Total withdrawal'], ['taxWithheld', 'Tax withheld'], ['netCash', 'After-tax cash'],
  ['endBal', 'End non-Roth balance'], ['rothTotal', 'Roth Total']
];
const series = [
  { key: 'endBal', label: 'Non-Roth balance', color: '#215fb2', axis: 'balance' },
  { key: 'rothTotal', label: 'Roth Total', color: '#7845a2', axis: 'balance' },
  { key: 'rmd', label: 'RMD', color: '#bc343e', axis: 'withdrawal' },
  { key: 'addl', label: 'Additional non-Roth', color: '#a2600a', axis: 'withdrawal', dash: [4, 3] },
  { key: 'totalW', label: 'Total withdrawal', color: '#267458', axis: 'withdrawal' }
];
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const shortMoney = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact' });
const byId = id => document.getElementById(id);
const chart = new Chart(byId('chart'), {
  type: 'line',
  data: {
    labels: [],
    datasets: series.map(s => ({
      label: s.label, data: [], yAxisID: s.axis, borderColor: s.color, backgroundColor: s.color,
      borderDash: s.dash, borderWidth: 2, pointRadius: 1.5, pointHoverRadius: 4
    }))
  },
  options: {
    responsive: true, maintainAspectRatio: false, animation: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { labels: { usePointStyle: true, boxWidth: 10, font: { size: 11 } } },
      tooltip: { callbacks: { label: ctx => ctx.dataset.label + ': ' + money.format(ctx.parsed.y) } }
    },
    scales: {
      x: { title: { display: true, text: 'Age' } },
      balance: {
        type: 'linear', position: 'left', beginAtZero: true,
        title: { display: true, text: 'Account balance' }, ticks: { callback: v => shortMoney.format(v) }
      },
      withdrawal: {
        type: 'linear', position: 'right', beginAtZero: true, grid: { drawOnChartArea: false },
        title: { display: true, text: 'Annual withdrawal' }, ticks: { callback: v => shortMoney.format(v) }
      }
    }
  }
});

const inputs = [...document.querySelectorAll('input[type="range"]')];
const formats = {
  start: money.format, expense: money.format, roth: money.format,
  growth: v => v.toFixed(1) + '%', tax: v => v + '%'
};
let tsv;
for (const [, title] of columns) {
  const th = document.createElement('th');
  th.scope = 'col';
  th.textContent = title;
  byId('columns').append(th);
}

function update() {
  const values = {};
  for (const input of inputs) {
    const value = input.valueAsNumber;
    values[input.id] = value;
    const formatted = formats[input.id] ? formats[input.id](value) : String(value);
    byId(input.id + 'Val').value = formatted;
    input.setAttribute('aria-valuetext', formatted);
  }
  const { rows, startAge, grossExpense } = project(values);
  byId('expenseNote').textContent = Number.isFinite(grossExpense)
    ? `To spend ${money.format(values.expense)} after tax, you need ${money.format(grossExpense)} from non-Roth funds before tax.`
    : 'At 100% tax, non-Roth withdrawals provide no spending money.';
  const last = rows[rows.length - 1];
  byId('rmdStartStat').textContent = startAge;
  byId('finalBalStat').textContent = money.format(last.endBal);
  byId('finalRothStat').textContent = money.format(last.rothTotal);
  byId('totalRMDStat').textContent = money.format(rows.reduce((sum, row) => sum + row.rmd, 0));
  byId('totalWithdrawStat').textContent = money.format(rows.reduce((sum, row) => sum + row.totalW, 0));

  chart.data.labels = rows.map(row => row.age);
  series.forEach((s, i) => { chart.data.datasets[i].data = rows.map(row => row[s.key]); });
  chart.update('none');

  const fragment = document.createDocumentFragment();
  const lines = [columns.map(([, title]) => title).join('\t')];
  for (const row of rows) {
    const tr = document.createElement('tr');
    const fields = columns.map(([key]) => {
      const td = tr.insertCell();
      td.textContent = key === 'age' || key === 'year' ? row[key] : money.format(row[key]);
      return Math.round(row[key]);
    });
    fragment.append(tr);
    lines.push(fields.join('\t'));
  }
  byId('rows').replaceChildren(fragment);
  tsv = lines.join('\n');
  byId('copy-status').textContent = '';
}

for (const input of inputs) input.addEventListener('input', update);
setupParameterFiles('extended', inputs, update);
byId('copyBtn').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(tsv);
    byId('copy-status').textContent = 'Table copied.';
  } catch {
    byId('copy-status').textContent = 'Clipboard access is unavailable. Use Download .tsv to save the table.';
  }
});
byId('downloadBtn').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([tsv], { type: 'text/tab-separated-values;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'retirement_rmd_extended.tsv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
update();
