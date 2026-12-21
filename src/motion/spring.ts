export class Spring {
  velocity = 0;
  constructor(public value = 0) {}

  pull(target: number, stiffness: number, damping: number, dt: number) {
    this.velocity += ((target - this.value) * stiffness - this.velocity * damping) * dt;
    this.value += this.velocity * dt;
  }
}
