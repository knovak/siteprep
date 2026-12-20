# What remained after a batch discard, December 19, 2026

All 12 ten-row trials released their download links and reported zero
retained output bytes. A separate test found that the serial queue still
held the final JPEG and its preview. The fix removes that reference.
The browser measurements below predate the fix.

## T8 and T11 evidence

The [PR #787 run](https://github.com/knovak/siteprep/actions/runs/50559397005)
used [3f1f0ed8e](https://github.com/knovak/siteprep/commit/3f1f0ed8e30b3b10d77afb9ee9b7b6816a3f8a3d)
on an Intel Xeon Platinum 8573C. The [main run](https://github.com/knovak/siteprep/actions/runs/50563868329)
used [30f7603f0](https://github.com/knovak/siteprep/commit/30f7603f02a928d56f1f235c69a57b38ef84898c)
on an AMD EPYC 9V45. Both used Linux x64 7.0.0-1020-azure, headless Chrome
158.0.8127.88 and Playwright WebKit 26.0. Both delivery artifacts matched
the same [build inputs](https://github.com/knovak/siteprep/blob/30f7603f02a928d56f1f235c69a57b38ef84898c/initiatives/photo-markers/work/pipeline/build-inputs.json).

For each trial I matched the downloaded ZIP and ten JPEGs to their run
report. The eleven URLs represented 3,750,024 bytes in Chrome and
3,735,326 in WebKit. After discard each report marked all eleven outputs
discarded, and the observer found zero live output URLs. Each 100-row
run also released all five ZIP parts. I rechecked the 588 downloaded
image hashes against the Pillow 13.0.0 verification records.

The [delivery test](../DELIVERY_TECHDOC.md) measured browser process
tree resident memory in MiB. Each sequence follows three successive
discards in one tab. The last column compares the first and third
two-second samples.

| Run | Immediately after discard | After two idle seconds | Idle change |
| --- | --- | --- | --- |
| PR Chrome | 2280.4 → 2368.7 → 1978.9 | 2284.2 → 2375.6 → 1977.5 | −306.7 |
| PR WebKit | 1847.9 → 1845.6 → 1844.8 | 1788.7 → 1800.8 → 1807.2 | +18.4 |
| Main Chrome | 2338.7 → 2289.7 → 2280.0 | 2331.8 → 2310.2 → 2293.9 | −37.9 |
| Main WebKit | 1846.0 → 1906.5 → 1912.2 | 1739.7 → 1774.5 → 1775.7 | +36.0 |

Every timed sample met its desktop target. Values are medians with
ranges in milliseconds. Both runs used the same 2000-pixel fixtures
and method as the [earlier measurements](linux-delivery-20261219.md).

| Run | Cold ready (3) | Draft (5) | Warm single (5) | Ten + ZIP (3) |
| --- | --- | --- | --- | --- |
| PR Chrome | 586 (571–1381) | 126 (122–151) | 767 (730–950) | 7076 (6806–7814) |
| PR WebKit | 639 (637–1022) | 123 (122–198) | 633 (617–835) | 5667 (5617–6045) |
| Main Chrome | 504 (452–1019) | 125 (111–143) | 501 (500–633) | 4431 (4377–4996) |
| Main WebKit | 504 (466–908) | 126 (123–182) | 403 (389–536) | 3425 (3422–3575) |

## Isolating the last result

The queue used `task.catch(() => {})` for its next operation. A successful
task passes its value through that promise. The idle pipeline therefore
kept the most recent export until another task replaced it. The queue
now waits for completion without storing the value. Callers still receive
the original result or error.

I used Node 23.11.0 with `--expose-gc` and the real queue and batch code.
For ten rows I substituted worker replies with a 231,845-byte array and
a 420 × 420 RGBA preview. I kept weak references to the 20 buffers,
discarded all outputs, waited one event-loop turn and requested collection.
The original queue retained the last two buffers, totaling 937,445 bytes.
The revised queue retained none in this test. Both reports showed zero.

One retained result of this size cannot explain the increase across
successive WebKit samples. Browser processes share pages and may reuse
allocations. The next Linux run measures seven discards and observes
transferred buffers without forcing collection. The browser probe also
checks the queue after real exports. No Safari or screen-reader result
follows from the Node test.

## Ordered timing samples

These samples retain the run order in milliseconds, rounded to 0.1 ms.

| Run | Cold ready | Draft | Warm single | Ten + ZIP |
| --- | --- | --- | --- | --- |
| PR Chrome | 1380.7, 586.3, 571.5 | 143.7, 124.8, 121.7, 125.7, 150.7 | 867.2, 733.4, 949.7, 766.5, 730.3 | 7814.2, 6805.9, 7075.6 |
| PR WebKit | 1022.5, 637.2, 639.0 | 197.7, 122.2, 121.9, 123.3, 140.6 | 834.9, 660.7, 632.1, 617.4, 632.9 | 6045.1, 5667.2, 5616.6 |
| Main Chrome | 1019.0, 451.8, 504.4 | 142.5, 116.2, 125.6, 110.7, 125.4 | 606.0, 500.3, 632.7, 500.5, 500.3 | 4996.1, 4430.6, 4376.7 |
| Main WebKit | 907.7, 503.7, 465.8 | 182.1, 122.7, 125.9, 129.3, 125.9 | 535.7, 419.2, 402.2, 389.1, 402.8 | 3575.0, 3425.5, 3422.2 |

## After the queue fix

The [delivery run for PR #790](https://github.com/knovak/siteprep/actions/runs/50568129707)
tested `44d2cbffc` on Linux x64, Intel Xeon Platinum 8573C. Its build
inputs matched the revised pipeline. I compared all 374 JPEG hashes,
including the ZIP members, with the independent Pillow 13.0.0 records.
All matched. Each browser produced seven ten-row batches. All 14
discards left zero live JPEG or ZIP links and zero reported bytes.

| Browser | Resident memory after two idle seconds, MiB, in run order | JPEG bytes still visible to the observer in each sample | Preview buffers in run order |
| --- | --- | --- | --- |
| Chrome 158.0.8127.88 | 2297.4, 2290.0, 1958.4, 1966.0, 1963.1, 1952.7, 1961.5 | 1,869,459 | 10, 4, 3, 4, 3, 4, 3 |
| WebKit 26.0 | 1783.0, 1814.1, 1793.5, 1707.0, 1804.5, 1807.2, 1801.1 | 1,862,110 | 1, 2, 1, 5, 6, 7, 2 |

Each preview was 705,600 bytes. The observed JPEG bytes stayed at one
batch in both engines. WebKit ended 18.1 MiB above its first sample
and below its second. Neither series grew steadily. Weak references can
still point to buffers awaiting collection. These samples cannot establish
when memory will return to the operating system.

Both browsers passed the draft, warm single and ten-row timing targets.
The respective medians in milliseconds were 124, 750 and 7190 in Chrome
and 123, 647 and 6250 in WebKit. The idle queue check passed in both.
