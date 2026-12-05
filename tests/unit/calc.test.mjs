import {
  decodeResistorBands,
  dividerForward,
  ledResistor,
  nearestE24,
  rcCutoff,
  solveOhm,
} from "../../lib/calc.ts"

let failed = 0
function check(name, cond, actual) {
  if (cond) {
    console.log("OK  ", name)
  } else {
    failed++
    console.log("FAIL", name, "→", actual)
  }
}

const ohm = solveOhm({ u: 5, r: 250 })
check("Ohm 5V/250R → I=20mA", ohm.ok && Math.abs(ohm.value.i - 0.02) < 1e-12, ohm)
check("Ohm 5V/250R → P=100mW", ohm.ok && Math.abs(ohm.value.p - 0.1) < 1e-12, ohm)

const ohm2 = solveOhm({ i: 0.02, p: 0.1 })
check("Ohm I,P → U=5V", ohm2.ok && Math.abs(ohm2.value.u - 5) < 1e-9, ohm2)
check("Ohm I,P → R=250R", ohm2.ok && Math.abs(ohm2.value.r - 250) < 1e-6, ohm2)

check("Ohm three fields rejected", solveOhm({ u: 1, i: 1, r: 1 }).ok === false, null)

const div = dividerForward(5, 10000, 10000)
check("Divider 5V/10k/10k → 2.5V", div.ok && Math.abs(div.value.vout - 2.5) < 1e-12, div)

const led = ledResistor(5, 2, 20)
check("LED 5V/2V/20mA → R=150", led.ok && Math.abs(led.value.resistor - 150) < 1e-9, led)
check("LED E24 → 150", led.ok && led.value.nearest === 150, led)
check("LED P=60mW", led.ok && Math.abs(led.value.power - 0.06) < 1e-12, led)

const rc = rcCutoff(1000, 100e-9)
check("RC 1k/100nF → 1.59kHz", rc.ok && Math.abs(rc.value.fc - 1591.549) < 0.01, rc)

const code = decodeResistorBands(["yellow", "violet", "red", "gold"])
check("4-band YV R gold → 4.7k", code.ok && code.value.ohms === 4700, code)
check("4-band tolerance 5%", code.ok && code.value.tolerance === 5, code)

const code5 = decodeResistorBands(["brown", "black", "black", "red", "brown"])
check("5-band 100×100 = 10k ±1%", code5.ok && code5.value.ohms === 10000 && code5.value.tolerance === 1, code5)

check("E24 nearest 148 → 150", nearestE24(148) === 150, nearestE24(148))
check("E24 nearest 4700 → 4700", nearestE24(4700) === 4700, nearestE24(4700))
check("E24 nearest 900 → 910", nearestE24(900) === 910, nearestE24(900))

if (failed) throw new Error(`${failed} calculator checks failed`)
