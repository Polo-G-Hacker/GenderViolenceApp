/**
 * An error the API sends back to the app on purpose, with a status code,
 * a stable `code` the app can test, and a calm message it can show.
 */
export class HttpError extends Error {
  /**
   * @param {number} status   HTTP status, e.g. 400
   * @param {string} code     e.g. "OTP_INVALID"
   * @param {string} message  shown to the user
   * @param {object} [details] extra data, e.g. { fields: { email: "..." } }
   */
  constructor(status, code, message, details = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}
