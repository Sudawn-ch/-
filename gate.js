const State = Object.freeze({
  UNKNOWN: 0, CLOSED: 1, OPENING: 2, OPEN: 3, CLOSING: 4, FAULT: 5
});

class Gate {
  state = State.CLOSED;
  occupied = false;
  protectedOpen = false;
  evacuating = false;
  count = 0;
  #timer;

  constructor(onChange = () => {}) {
    this.onChange = onChange;
  }

  #transition(state, next) {
    clearTimeout(this.#timer);
    this.state = state;
    if (next !== undefined) {
      this.#timer = setTimeout(() => this.#transition(next), 1000);
    }
    this.onChange();
  }

  get canOpen() {
    return !this.evacuating && this.state === State.CLOSED;
  }

  get canClose() {
    return !this.evacuating && !this.occupied && this.state === State.OPEN;
  }

  get canFault() {
    return !this.evacuating && this.state !== State.FAULT && this.state !== State.UNKNOWN;
  }

  open() {
    if (this.canOpen) this.#transition(State.OPENING, State.OPEN);
  }

  close() {
    if (this.canClose) this.#transition(State.CLOSING, State.CLOSED);
  }

  setOccupied(value) {
    if (this.state === State.FAULT) return;
    this.occupied = value;
    if (!value) this.protectedOpen = false;
    if (value && this.state === State.CLOSING) {
      this.protectedOpen = true;
      this.#transition(State.OPENING, State.OPEN);
    } else {
      this.onChange();
    }
  }

  finishOpening() {
    if (this.state === State.OPENING) this.#transition(State.OPEN);
  }

  fault() {
    if (!this.canFault) return;
    this.protectedOpen = false;
    this.#transition(State.FAULT);
  }

  reset() {
    if (this.evacuating || this.state === State.UNKNOWN) return;
    this.protectedOpen = false;
    this.#transition(State.UNKNOWN, State.CLOSED);
  }

  setEvacuation(active) {
    if (active === this.evacuating) return;
    this.evacuating = active;
    this.protectedOpen = false;
    this.#transition(active ? State.OPEN : State.CLOSED);
  }

  pass() {
    if (this.state !== State.OPEN) return;
    this.count++;
    this.onChange();
  }
}

if (typeof module !== 'undefined') module.exports = { Gate, State };
