import type { Rgb } from "../../color";

type Value = number | boolean | readonly number[] | Rgb;

export class Program {
  private readonly program: WebGLProgram;
  private readonly uniforms = new Map<string, (value: Value) => void>();

  constructor(private readonly gl: WebGL2RenderingContext, vertex: string, fragment: string) {
    this.program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(shader) ?? "Shader failed");
      gl.attachShader(this.program, shader);
    }
    gl.linkProgram(this.program);
    if (!gl.getProgramParameter(this.program, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(this.program) ?? "Program failed");
    const count = gl.getProgramParameter(this.program, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < count; i++) {
      const { name, type } = gl.getActiveUniform(this.program, i)!;
      this.uniforms.set(name, this.setter(gl.getUniformLocation(this.program, name)!, type));
    }
  }

  use() {
    this.gl.useProgram(this.program);
  }

  /** Values the compiler dropped because this program doesn't use them are skipped. */
  set(values: Record<string, Value>) {
    for (const [name, value] of Object.entries(values)) this.uniforms.get(name)?.(value);
  }

  private setter(location: WebGLUniformLocation, type: number): (value: Value) => void {
    const { gl } = this;
    switch (type) {
      case gl.FLOAT: return (v) => gl.uniform1f(location, v as number);
      case gl.FLOAT_VEC2: return (v) => gl.uniform2fv(location, v as number[]);
      case gl.FLOAT_VEC3: return (v) => gl.uniform3fv(location, v as number[]);
      case gl.FLOAT_VEC4: return (v) => gl.uniform4fv(location, v as number[]);
      case gl.FLOAT_MAT3: return (v) => gl.uniformMatrix3fv(location, true, v as number[]);
      default: return (v) => gl.uniform1i(location, Number(v));
    }
  }
}
