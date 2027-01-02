# Private AI compute cluster

Open [index.html](index.html) in a modern browser. The complete directory works from disk. The pages use local files, with no analytics, live inference or remote assets. Following a reference opens the publisher’s site. Use [guide.pdf](guide.pdf) for an offline reading copy.

## Pick a starting point

| If you are deciding… | Start here | Then try |
|---|---|---|
| What to adopt | [Survey and comparison](guide.html#survey) | [Three-minute sponsor briefing](talks.html#decision/1) |
| Who can run a skill | [Request and permission checks](guide.html#skills) | [Seven-minute user briefing](talks.html#users/1) and [approval replay](lab.html#policy) |
| How to operate the cluster | [Worker layout](guide.html#layout) | [Fifteen-minute operator briefing](talks.html#operators/1) and [host loss](lab.html#host) |
| Which model to try | [Inspect the measured answers](benchmarks.html) | [GPU test plan](guide.html#models-3) and [memory estimator](lab.html#memory) |
| How to share costs | [Monthly allocation](guide.html#money) | [Cost calculator](lab.html#cost) and [competing teams](lab.html#sharing) |
| Whether one workstation will do | [Home appendix](guide.html#home) | [Five-minute home briefing](talks.html#household/1) and [model switching](lab.html#home) |

In a briefing use the arrow keys, Home and End. Open presenter notes for the speaking points. Printing includes all slides in that briefing. The [pilot worksheet](readiness.html) records test outcomes for a shared or personal system. Save it locally before closing. The JSON includes both profiles. Use non-sensitive evidence IDs only.

## Try the service without hardware

From this directory on a private Linux machine with Python 3.10 or newer, run

```sh
python3 -B kit/harness.py demo
python3 -B kit/showback.py kit/example-usage.json
```

Follow the [kit instructions](kit/README.md) to create test accounts, install a skill, try a real local model, monitor the service and restore a backup. [kit.zip](kit.zip) is a smaller standalone download of the code and experiment files. It has the same `kit/` directory. No weights or engine binaries are included.

The example assumes two internal projects, four GPUs and one trusted operator for the lab. Keep the service on loopback and use synthetic data. It demonstrates authorization, usage and recovery. External review stops before sending anything. It cannot isolate hostile tenants, approve production deployment or issue real invoices.

## Distinguish measurements from estimates

* The [recorded JSON](results/) contains measured CPU runs with short synthetic prompts. Test GPU performance, licenses and task quality separately for each release.
* Queue and sharing results use a seeded simulator and assumed service rates. Its outputs are independent of the CPU measurements. Budget figures use illustrative inputs.
* The design survey uses the [primary references](guide.html#sources). It identifies integration work and test conditions. No vendor security certification or benchmark ranking is implied.

## Recheck the files

These checks require Python with SQLite and Node 18 or newer. HTTP tests open temporary loopback sockets. No weights are required.

```sh
(cd kit && python3 -B -m unittest -v)
node check-simulation.cjs
python3 -B package-kit.py
```

The JavaScript check replays the published scenarios and verifies the chart. The Python packager recomputes browser evidence, checks the downloadable archive against an explicit file list and validates local page links. After reviewing intentional data changes, use `node check-simulation.cjs --write` first if simulation data changed, then `python3 -B package-kit.py --write`. Keep live keys, databases, model files, logs and saved worksheets outside the demo tree.

The HTML guide is the reading source. Its print stylesheet supplies page numbers, a cover and a contents page. In a full repository checkout with the project’s Chromium installed, run `node print-guide.cjs` here to refresh the PDF. Check the printed chapter starts and page breaks whenever it changes. `briefings.js` holds the slide text and presenter notes. Repository browser tests are in `tests/e2e/private-ai-cluster.spec.js`.

The illustrations were made for this guide with OpenAI ImageGen. Public Sans is distributed under the [SIL Open Font License](assets/public-OFL.txt). The charts are generated from the included calculations.
