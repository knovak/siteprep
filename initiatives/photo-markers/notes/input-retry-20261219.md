# Photo Markers keyboard recovery · December 19, 2026

I served a copy of the built application in a nested directory on
loopback. The checks used Chrome 159.0.8154.112 on macOS 27.3 and
fictional records.

## Start without the JPEG encoder

I withheld `mozjpeg_enc.wasm` before opening One marker and CSV batch.
On each page the missing file was identified, generation was disabled
and Retry preparation had focus. Pressing Enter once more with the file
still missing left focus on Retry. The button referred to the error by
its status ID. Both pages showed a three-pixel focus outline.

I restored the file and pressed Enter again on each page. Focus moved
to the Ready message. Tab reached Title on One marker and Download CSV
template on CSV batch. Neither page needed a reload.

## Recover from input errors

| Action | What Chrome showed |
| --- | --- |
| Choose a CSV with the title column and rows Spring and Fall. Paste a second list with two title columns. Tab to Review pasted CSV and press Enter. | Focus returned to CSV text. The alert read “Duplicate CSV header.” Both earlier rows stayed valid. |
| Correct the text to a single title column and a Winter row and review again. | The error cleared. Winter replaced the two earlier rows. |
| Choose a file with invalid UTF-8. | The CSV picker had focus and a message explaining how to resave the file. Winter remained valid. |
| Choose an invalid TTF twice, using Enter for the second attempt. | The font picker was enabled with focus and its own error. The CSV error remained. The font list still contained only the bundled font. |
| Choose the bundled font as a local file. | The font picker kept focus, the key list gained local-3 and the font error cleared. |
| Use Enter to choose a duplicate-header CSV and then the valid Spring and Fall file. | The picker kept focus. Its invalid state and error association cleared on success. The two records passed review. |

Generate batch verified both JPEGs and put them in one 458.2 KiB part.
Focus moved to Resume. Discard all retained output marked both records
and the part discarded. No file was downloaded or independently decoded
in this check.

All 88 browser-free tests passed. The updated Playwright journeys passed
syntax checks only. These checks did not test spoken screen-reader output.
