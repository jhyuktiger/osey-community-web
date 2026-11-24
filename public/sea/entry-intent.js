const roomPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const meetPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const replyPattern = /^[a-f0-9]{64}$/;
const challengePattern = /^[a-f0-9]{32}$/;

function singleValue(params, name, accepts) {
  const values = params.getAll(name);
  return values.length === 1 && accepts(values[0]) ? values[0] : null;
}

/** Read provisional entry intent without loading the world or consuming a link. */
export function readSeaEntryIntent({ search = '', hash = '' } = {}) {
  const query = new URLSearchParams(search);
  const requestedRoom = singleValue(query, 'room', value => roomPattern.test(value));
  const intent = {
    requestedRoom, invitationKind: null, meetToken: null, replyToken: null,
    sledToken: null, skippingToken: null, greeting: null,
  };
  if (!requestedRoom) return intent;

  const fragment = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
  intent.meetToken = singleValue(query, 'meet', value => meetPattern.test(value));
  intent.replyToken = singleValue(fragment, 'reply', value => replyPattern.test(value));
  intent.sledToken = singleValue(query, 'sled', value => challengePattern.test(value));
  intent.skippingToken = singleValue(query, 'skip', value => challengePattern.test(value));
  intent.greeting = singleValue(query, 'hello', value => ['rest', 'work', 'quiet'].includes(value));
  intent.invitationKind = intent.meetToken ? 'meet'
    : intent.replyToken ? 'reply'
    : intent.sledToken ? 'sled'
    : intent.skippingToken ? 'skip'
    : intent.greeting ? 'hello' : null;
  return intent;
}

/** The accepted server room determines whether invitation guidance can win. */
export function resolveSeaArrival({ intent, roomId, profileChosen = false, recovered = false }) {
  if (intent.requestedRoom && intent.requestedRoom === roomId && intent.invitationKind) {
    return { kind: 'invitation', invitationKind: intent.invitationKind, showFirstStep: false };
  }
  const kind = recovered === true ? 'recovered' : profileChosen === true ? 'returning' : 'first-visit';
  return { kind, invitationKind: null, showFirstStep: kind === 'first-visit' };
}
