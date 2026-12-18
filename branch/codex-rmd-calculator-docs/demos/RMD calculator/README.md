# RMD calculator

The [basic calculator](index.html) projects the balance of a tax-deferred
retirement account using a fixed annual growth rate, required minimum
distributions (RMDs) and a target annual withdrawal. The [extended version](extended.html)
adds spending, tax withholding and Roth conversions. See the
[instructions](instructions.html) for both versions and a worked example.

## Implementation

The basic calculator is the demo’s main page. [demo.json](demo.json) supplies
the links to the instructions and extended version in the generated demos index.
The extended page runs [extended.js](extended.js) and uses a local copy of
Chart.js 4.4.1 under `vendor/` so the graph also works offline. The
[license](vendor/Chart-LICENSE.txt) accompanies the upstream UMD distribution.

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
