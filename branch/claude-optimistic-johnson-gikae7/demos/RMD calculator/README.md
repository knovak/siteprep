# RMD calculator

The [basic calculator](index.html) projects the balance of a tax-deferred
retirement account using a fixed annual growth rate, required minimum
distributions (RMDs) and a target annual withdrawal. The [extended version](extended.html)
adds spending, tax withholding and Roth conversions. See the
[instructions](instructions.html) for both versions and a worked example.

## Implementation

The basic calculator is the demo’s main page. [demo.json](demo.json) supplies
the links to the instructions and extended version in the generated demos index.
The extended page runs [extended.js](extended.js). Both versions use the
local copy of Chart.js 4.4.1 under `vendor/` so the graph works offline.
The [Chart.js license](vendor/Chart-LICENSE.txt) accompanies the distribution.

## Parameter files

[parameters.js](parameters.js) reads and writes YAML in the browser. Export
uses the local calendar date for `RMD_parameters_yyyymmdd.yaml`. The file
contains a single mapping with the calculator version and one number per
slider. Amounts are dollars and rates are percentages, so `6` means 6%.

```yaml
calculator: extended
years: 30
start: 1000000
age: 65
growth: 6
expense: 40000
roth: 20000
tax: 25
```

For `calculator: basic`, use `target` for total annual withdrawals in place
of `expense`, `roth` and `tax`. In the extended version, `expense` is the
after-tax budget and `roth` is the before-tax conversion target.

Import checks the version, keys, and each slider’s minimum, maximum and step
before changing any input. A successful import refreshes the projection once.
The file stays on the device. The YAML parser is the browser distribution
of [js-yaml](https://github.com/nodeca/js-yaml) 4.3.2, stored locally in
`vendor/js-yaml.min.js` with its [MIT license](vendor/js-yaml-LICENSE.txt).

## Extended model

The extended model takes an after-tax spending budget and a gross Roth
conversion target. It divides the budget by the fraction left after withholding
to find the gross non-Roth amount needed for expenses. At 100% withholding a
positive budget cannot be met from the non-Roth account, so the withdrawal
is capped at the available balance and yields no cash. The model adds the
gross conversion target to the gross expense amount and uses the basic
calculator's RMD floor and balance cap. Both accounts grow before withdrawals.

Expenses take priority. Only amounts above both the RMD and the gross
expense amount can fund a conversion. The conversion counts once in non-Roth
withdrawals and enters the Roth after withholding. When the non-Roth funds
fall short, the conversion is zero. The model subtracts spendable non-Roth
cash from the budget and draws the difference from the Roth, capped at its
balance after growth. For example, a $40,000 budget, $30,000 in non-Roth
funds and a 25% tax rate require a $17,500 tax-free Roth draw.

The Roth draw adds to total withdrawals and after-tax cash. The summary, graph,
table and TSV export use the same annual records. The RMD browser tests compare
the extended non-Roth projection with the basic calculator and check withholding,
shortfalls, RMD limits, compounding and exported values.
