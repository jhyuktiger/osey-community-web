/** The recipient is trusted site configuration; only subject and body are user input. */
export function createInquiryMailto(recipient: string, subject: string, body: string): string {
  function encode(value: string) {
    // Lone UTF-16 surrogates can otherwise make encodeURIComponent throw.
    const wellFormed = Array.from(value, character => character.length === 1 && /[\uD800-\uDFFF]/.test(character) ? '\uFFFD' : character).join('');
    return encodeURIComponent(wellFormed).replace(/[!'()*]/g, character => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);
  }
  const singleLineSubject = subject.replace(/[\u0000-\u001F\u007F-\u009F]+/g, ' ');
  const crlfBody = body.replace(/\r\n|\r|\n/g, '\r\n');
  return `mailto:${recipient}?subject=${encode(singleLineSubject)}&body=${encode(crlfBody)}`;
}
