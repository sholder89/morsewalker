<h1>
Morse Walker
<img
    src="./src/img/morsewalker-logo.png"
    alt="Morse Walker logo"
    style="vertical-align: top;"
    height="40" />
</h1>

Morse Walker is a web-based CW pileup training application inspired by VE3NEA's Morse Runner.
This tool allows amateur radio operators to practice different contesting and activation scenarios,
improve their pileup handling skills, and enhance their overall proficiency in CW.

**This is an unofficial fork of [Morse Walker](https://github.com/sc0tfree/morsewalker) by Henry Prince, W6NYC.** It
starts from the original's `v1` branch and adds spaced-out pileups with callers who give up, varied POTA contacts, and a
phone layout. It sends no usage statistics.

- This copy: https://sholder89.github.io/morsewalker/
- The original: https://morsewalker.com

### Supported Modes

- Single Caller - only one station responding at a time.
- Basic Contest - exchange callsign and serial number.
- Field Day - exchange callsign, operating class, and ARRL/RAC section.
- POTA Activator - exchange callsign and state in a POTA-style format.
- CW Ops Test (CWT) - exchange callsign, name and CW Ops number in the CWT QSO format.
- K1USN SST - exchange callsign, name, and state in the SST QSO format.

### Pileup Behavior

- **Min Tone Gap** keeps callers off each other's pitch. Set it to 0 to allow any overlap.
- **Give Up After** limits how many times a pileup caller tries before leaving. Set it to 0 for endless patience.
- Sending `NIL` dismisses everyone who just answered and reveals their callsigns in the results.
- **Vary POTA Wording** mixes in greetings, signal reports, and sign-offs so POTA contacts are not identical. Fill in your First Name and about one caller in three uses it.

### On a Phone

Practice fits on one screen that does not scroll. One large button moves the contact along: CQ, then Send, then TU. While
you type, a row of number keys floats above the phone's own keyboard, and `AGN?`, `QRS`, and `NIL` take one tap. Close the
keyboard to see your results, and tap the gear for the settings. The screen follows the phone's light or dark appearance.

If a phone stays silent, add `?audio-status` to the address to see what its audio engine reports.

### How to "Cheat"

To help you get started, or to diagnose software issues, Morse Walker includes a "cheat" mode that displays the callsign
and other information of the responding stations. To see
this, [open your browser's JavaScript console](https://help.lucid.co/hc/en-us/articles/360049395772-Troubleshooting-Open-the-JavaScript-Console).

## How it Works

Morse Walker leverages the Web Audio API to generate realistic CW tones. It generates randomized station objects, each
containing its own cw player (with unique wpm, tone, and volume) that is driven by an `OscillatorNode` within a shared
`AudioContext`. A `GainNode` is added to simulate optional QSB, which is controlled via depth, frequency, and randomized
phase offsets for natural variation. The volumes of grouped oscillators (i.e., responding stations in a pileup) are
normalized to prevent audio popping. The shared `AudioContext` allows fore more efficient resource management, enabling
multiple stations to play simultaneously without any significant performance degradation.

View the JSDocs at https://morsewalker.com/docs.

## Local Development

### Prerequisites

- Node.js and npm
- A modern web browser

### Installation

1. Clone the repository: `git clone https://github.com/sholder89/morsewalker.git && cd morsewalker`
1. Install dependencies: `npm install`
1. Start the development server: `npm start`

This will open the application in your default browser.

#### Building for Production

To build the project for production, run: `npm run build`

The build files will be located in the `dist` directory.

# Feedback and Contributions

Please don't send problems with this copy to the original author. Check first whether they also happen on
[MorseWalker.com](https://morsewalker.com); if so, report them to the
[original project](https://github.com/sc0tfree/morsewalker/issues/new/choose).

### Updating the Hosted Copy

GitHub Pages serves the `gh-pages` branch, which holds only the built site. Run `npm run build` and commit the contents
of `dist` to that branch.
