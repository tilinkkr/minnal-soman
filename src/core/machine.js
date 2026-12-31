// Finite state machine. One state is live at a time; a state is {enter, update, exit}.
// Transitions requested during an update are applied once, after it, so no state ever half-runs.
export class Machine {
  constructor(ctx, states) { this.ctx = ctx; this.states = states; this.name = null; this.pending = null; this.time = 0; this.log = []; }
  go(name, data) { if (!this.states[name]) throw new Error('Unknown state ' + name); this.pending = { name, data }; }
  get state() { return this.states[this.name]; }
  update(dt) {
    if (this.pending) {
      const { name, data } = this.pending; this.pending = null;
      this.state?.exit?.(this.ctx); this.name = name; this.time = 0; this.log.push(name);
      this.state.enter?.(this.ctx, data);
    }
    this.time += dt; this.state?.update?.(this.ctx, dt, this.time);
  }
}
