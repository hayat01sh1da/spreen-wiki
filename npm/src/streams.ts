/** Where a command writes to. `process.stdout` and `process.stderr` fit. */
export interface Output {
  write(text: string): unknown;
}

export interface Streams {
  stdout: Output;
  stderr: Output;
}
