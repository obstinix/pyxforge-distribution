// A spring that can be caught: it always goes on from where it is and as fast as it is.
export class Spring {
  v = 0;
  /**
   * @param x where it is
   * @param quick how fast it answers, in radians a second: 14 takes about half a second
   * @param firm 1 comes to rest without passing its goal, less swings past it a little
   * @param near how close to its goal counts as there
   */
  constructor(public x: number, private quick = 14, private firm = 0.86, private near = 0.001, public goal = x) {}

  /** Moves it on. Returns false once it is there. */
  step(dt: number): boolean {
    // In small steps, so that it is the same at any number of pictures a second.
    for (let left = Math.min(dt, 0.064); left > 0; left -= 0.004) {
      const h = Math.min(0.004, left);
      this.v += ((this.goal - this.x) * this.quick ** 2 - 2 * this.firm * this.quick * this.v) * h;
      this.x += this.v * h;
    }
    if (Math.abs(this.goal - this.x) > this.near || Math.abs(this.v) > this.near * 12) return true;
    this.x = this.goal;
    this.v = 0;
    return false;
  }
  jump(x: number): void {
    this.x = this.goal = x;
    this.v = 0;
  }
}
