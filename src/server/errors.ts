/** An error whose message is safe and useful to show to the user. */
export class PublicError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "PublicError";
  }
}
